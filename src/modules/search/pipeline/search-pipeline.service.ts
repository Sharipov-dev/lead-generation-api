import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../../config/configuration.js';
import type { Place, SiteAnalysis } from '../../../generated/prisma/client.js';
import { PlacesBudget } from '../../places/api/places-budget.js';
import { PlacesRepository } from '../../places/repositories/places.repository.js';
import { findChains, type BusinessGroup } from '../../places/services/business-grouping.js';
import { SiteAnalysisService } from '../../site-analysis/services/site-analysis.service.js';
import { avoidedTypes, resolveAreas, resolveNiches, type SearchAreaInput } from '../catalog/search-catalog.js';
import { CoverageService } from '../coverage/coverage.service.js';
import { EnrichmentService, type EnrichmentStep } from '../enrichment/enrichment.service.js';
import { DeliveryQueries } from '../repositories/delivery.queries.js';
import { SearchInputsRepository, type SearchInputs } from '../repositories/search-inputs.repository.js';
import { SearchRunsRepository, type CandidateRecord, type RunProgress } from '../repositories/search-runs.repository.js';
import { aiCostUsd } from '../../scoring/ai-pricing.js';
import { LeadScorer, type AiScore } from '../scoring/lead-scorer.js';
import { candidateBusinesses, toListing } from '../selection/grouping.js';
import {
  buildSkipList,
  codeScore,
  poolCutoffs,
  rankOf,
  rejectReason,
  type RejectReason,
  type SelectionContext,
  type SignalMap,
} from '../selection/selection.js';

export const PIPELINE = {
  /** businesses to have in hand per requested one before stopping to buy data */
  overfetch: 3,
  /** purchase steps between two selection passes */
  enrichmentBatchSteps: 5,
  /** top businesses whose websites are analysed: requested × this */
  siteAnalysisFactor: 3,
  /** top businesses sent to AI scoring: requested × this */
  aiScoringFactor: 2,
  /** weight of the AI score (0..1) against the code score in the final rank */
  aiWeight: 0.6,
  /** how often coverage progress is written while a niche is being swept, ms */
  progressSaveMs: 2000,
} as const;

/** The run could not start for a reason the user can fix. */
export class RunInputError extends Error {}

interface RankedBusiness {
  group: BusinessGroup;
  primary: Place;
  score: number;
  rank: number;
}

/**
 * One search run: coverage (free) → buy data for new places, lazily →
 * filters → businesses → website analysis of the top → AI scoring of the
 * top (if enabled) → delivery within the quota.
 */
@Injectable()
export class SearchPipelineService {
  private readonly logger = new Logger(SearchPipelineService.name);

  constructor(
    private readonly runs: SearchRunsRepository,
    private readonly inputs: SearchInputsRepository,
    private readonly coverage: CoverageService,
    private readonly enrichment: EnrichmentService,
    private readonly places: PlacesRepository,
    private readonly delivery: DeliveryQueries,
    private readonly sites: SiteAnalysisService,
    private readonly scorer: LeadScorer,
    private readonly config: ConfigService<AppConfig, true>,
  ) {}

  async execute(runId: string): Promise<void> {
    const run = await this.runs.findById(runId);
    if (!run || (run.status !== 'queued' && run.status !== 'running')) return;
    await this.runs.start(runId);
    const progress: RunProgress = { stage: 'coverage' };
    const placesConfig = this.config.get('places', { infer: true });
    const budget = new PlacesBudget(placesConfig.paidEnabled, placesConfig.maxUsdPerRun);
    const save = () => this.runs.setProgress(runId, progress, budget.spentUsd);
    // coverage of a big area takes minutes: write its progress as it goes,
    // at most every progressSaveMs and never two writes at once
    let lastSave = Date.now();
    let saving: Promise<void> | null = null;
    const saveSoon = () => {
      if (saving || Date.now() - lastSave < PIPELINE.progressSaveMs) return;
      lastSave = Date.now();
      saving = save()
        .catch((error: unknown) => this.logger.warn(`Run ${runId}: progress not saved: ${(error as Error).message}`))
        .finally(() => {
          saving = null;
        });
    };
    const flush = async () => {
      await saving;
      await save();
    };

    try {
      const inputs = await this.inputs.load(run.ownerId);
      if (!inputs?.profile.completedAt) throw new RunInputError('Finish onboarding before searching');
      const { profile } = inputs;

      const niches = resolveNiches(profile.industries);
      const areas = resolveAreas(profile.areas as unknown as SearchAreaInput[]);
      progress.unsupportedNiches = niches.unsupported;
      progress.unknownAreas = areas.unknown.map((a) => `${a.city}, ${a.region}`);
      if (niches.queryKeys.size === 0) throw new RunInputError('None of the chosen industries can be searched on Google Maps');
      if (areas.areas.length === 0) throw new RunInputError('None of the chosen areas is known');
      await save();

      // 1. coverage: every place id of every niche in every area (free)
      const pool = new Set<string>();
      let base = { cellsVisited: 0, cellsSwept: 0, freeRequests: 0 };
      for (const area of areas.areas) {
        for (const queryKey of niches.queryKeys.keys()) {
          const result = await this.coverage.collect(queryKey, area, runId, (p) => {
            progress.cellsVisited = base.cellsVisited + p.cellsVisited;
            progress.cellsSwept = base.cellsSwept + p.cellsSwept;
            progress.freeRequests = base.freeRequests + p.requests;
            progress.placesFound = pool.size + p.placesFound;
            saveSoon();
          });
          result.placeIds.forEach((id) => pool.add(id));
          base = {
            cellsVisited: base.cellsVisited + result.cellsVisited,
            cellsSwept: base.cellsSwept + result.cellsSwept,
            freeRequests: base.freeRequests + result.requests,
          };
          progress.placesFound = pool.size;
          await flush();
        }
      }
      const poolIds = [...pool];

      // 2. buy data for new places until there are enough candidates
      progress.stage = 'enrichment';
      await save();
      const target = run.requested * PIPELINE.overfetch;
      const steps: EnrichmentStep[] = await this.enrichment.plan(poolIds);
      let selection = await this.select(poolIds, inputs, areas.areas, undefined);
      while (selection.businesses.length < target && steps.length > 0 && !progress.paidStoppedBy) {
        const batch = await this.enrichment.runBatch(steps, budget, PIPELINE.enrichmentBatchSteps);
        if (batch.stoppedBy) progress.paidStoppedBy = batch.stoppedBy;
        selection = await this.select(poolIds, inputs, areas.areas, undefined);
        progress.placesWithData = selection.withData;
        progress.candidates = selection.businesses.length;
        await save();
        if (batch.enriched === 0 && !batch.stoppedBy) break;
      }
      progress.stage = 'selection';
      progress.placesWithData = selection.withData;
      progress.candidates = selection.businesses.length;
      await save();

      // 3. website analysis of the top businesses, then select again with what the sites tell
      progress.stage = 'sites';
      await save();
      const top = selection.businesses.slice(0, run.requested * PIPELINE.siteAnalysisFactor);
      const websites = top.map((b) => b.primary.website).filter((w): w is string => !!w);
      const byDomain = await this.sites.analyzeMany(websites);
      const siteMap = new Map<string, SiteAnalysis>();
      for (const b of top) {
        const domain = b.primary.website ? this.sites.domainOf(b.primary.website) : null;
        const site = domain ? byDomain.get(domain) : undefined;
        if (site) siteMap.set(b.primary.id, site);
      }
      progress.sitesAnalyzed = byDomain.size;
      const withSites = await this.select(
        top.flatMap((b) => b.group.listings.map((l) => l.id)),
        inputs,
        areas.areas,
        siteMap,
      );
      let ranked = withSites.businesses;
      let aiScores = new Map<string, AiScore>();

      // 4. AI scoring of the best, if the scoring service is configured
      if (this.scorer.isEnabled() && ranked.length > 0) {
        progress.stage = 'scoring';
        await save();
        const scored = await this.applyAiScores(runId, ranked, inputs, siteMap, run.requested * PIPELINE.aiScoringFactor, withSites.reasons);
        ranked = scored.ranked;
        aiScores = scored.scores;
        progress.aiScored = scored.scores.size;
      }

      // 5. delivery within the quota
      progress.stage = 'delivery';
      await save();
      const delivered = await this.delivery.deliver(
        run.ownerId,
        runId,
        ranked.map((b) => ({ primaryId: b.primary.id, placeIds: b.group.listings.map((l) => l.id) })),
        run.requested,
      );

      await this.runs.saveCandidates(runId, this.candidateRecords(poolIds, selection, withSites, ranked, aiScores));
      progress.stage = 'done';
      await save();
      await this.runs.finish(runId, delivered.length >= run.requested ? 'done' : 'exhausted');
      this.logger.log(`Run ${runId}: delivered ${delivered.length}/${run.requested}, spent ~$${budget.spentUsd.toFixed(3)}`);
    } catch (error) {
      await save().catch(() => undefined);
      await this.runs.finish(runId, 'failed', error instanceof Error ? error.message : String(error));
      if (!(error instanceof RunInputError)) throw error;
    }
  }

  /** Filters the places and groups the survivors into ranked businesses. */
  private async select(
    ids: readonly string[],
    inputs: SearchInputs,
    areas: SelectionContext['areas'],
    sites: ReadonlyMap<string, SiteAnalysis> | undefined,
  ): Promise<{ businesses: RankedBusiness[]; reasons: Map<string, RejectReason | null>; withData: number }> {
    const { profile } = inputs;
    const places = await this.places.findByIds(ids);
    const enterprise = places.filter((p) => p.dataTier === 'enterprise');
    const domains = [...new Set(enterprise.map((p) => p.domain).filter((d): d is string => !!d))];
    const chainDomains = new Set(findChains((await this.places.findByDomains(domains)).map(toListing)).map((c) => c.domain));

    const ctx: SelectionContext = {
      areas,
      seenPlaceIds: inputs.seenPlaceIds,
      skip: buildSkipList(profile.exclusions),
      avoidTypes: avoidedTypes(profile.avoid),
      channels: profile.channels,
      noChains: profile.noChains,
      chainDomains,
      popularity: profile.popularity,
      popularityCutoffs: poolCutoffs(enterprise),
      signals: (profile.signals ?? {}) as SignalMap,
      sites,
    };

    const reasons = new Map<string, RejectReason | null>();
    const byId = new Map(places.map((p) => [p.id, p]));
    for (const id of ids) {
      const place = byId.get(id);
      reasons.set(id, place ? rejectReason(place, ctx) : 'no_data');
    }
    const passing = places.filter((p) => reasons.get(p.id) === null);
    const { groups, seenBusinessIds } = candidateBusinesses(passing, inputs.seenPlaces);
    for (const id of seenBusinessIds) reasons.set(id, 'already_seen_business');

    const businesses = groups
      .map((group) => {
        const primary = byId.get(group.primary.id)!;
        const score = codeScore(primary, ctx);
        return { group, primary, score, rank: rankOf(score, primary.timesShown) };
      })
      .sort((a, b) => b.rank - a.rank);
    return { businesses, reasons, withData: enterprise.length };
  }

  private async applyAiScores(
    runId: string,
    ranked: RankedBusiness[],
    inputs: SearchInputs,
    sites: ReadonlyMap<string, SiteAnalysis>,
    limit: number,
    reasons: Map<string, RejectReason | null>,
  ): Promise<{ ranked: RankedBusiness[]; scores: Map<string, AiScore> }> {
    const head = ranked.slice(0, limit);
    const { scores, usage } = await this.scorer.score(
      inputs.profile,
      head.map((b) => ({ place: b.primary, site: sites.get(b.primary.id) ?? null })),
    );
    if (usage) {
      const cost = aiCostUsd(usage);
      if (cost === null) this.logger.warn(`No price for AI model ${usage.model}; its spend is recorded as $0`);
      await this.runs.recordAiUsage(runId, usage, cost ?? 0);
    }
    const rescored = head
      .filter((b) => {
        if (scores.get(b.primary.id)?.verdict !== 'no_fit') return true;
        reasons.set(b.primary.id, 'ai_no_fit');
        return false;
      })
      .map((b) => {
        const ai = scores.get(b.primary.id)?.score;
        const score = ai == null ? b.score : (1 - PIPELINE.aiWeight) * b.score + PIPELINE.aiWeight * (ai / 100);
        return { ...b, score, rank: rankOf(score, b.primary.timesShown) };
      })
      .sort((a, b) => b.rank - a.rank);
    return { ranked: [...rescored, ...ranked.slice(limit)], scores };
  }

  private candidateRecords(
    poolIds: readonly string[],
    first: { reasons: Map<string, RejectReason | null>; businesses: RankedBusiness[] },
    final: { reasons: Map<string, RejectReason | null>; businesses: RankedBusiness[] },
    ranked: readonly RankedBusiness[],
    ai: ReadonlyMap<string, AiScore>,
  ): CandidateRecord[] {
    // later lists win: `ranked` carries the scores after the AI re-ranking
    const scored = new Map<string, RankedBusiness>();
    for (const b of [...first.businesses, ...final.businesses, ...ranked]) scored.set(b.primary.id, b);
    return poolIds.map((placeId) => {
      const reason = final.reasons.has(placeId) ? final.reasons.get(placeId)! : (first.reasons.get(placeId) ?? null);
      const b = scored.get(placeId);
      const a = ai.get(placeId);
      return {
        placeId,
        rejectReason: reason,
        score: b?.score ?? null,
        rank: b?.rank ?? null,
        aiScore: a?.score ?? null,
        aiVerdict: a?.verdict ?? null,
        aiReasons: a?.reasons ?? [],
      };
    });
  }
}
