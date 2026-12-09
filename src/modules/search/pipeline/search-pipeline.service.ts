import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../../config/configuration.js';
import type {
  Place,
  SearchRun,
  SiteAnalysis,
} from '../../../generated/prisma/client.js';
import { PlacesBudget } from '../../places/api/places-budget.js';
import { PlacesRepository } from '../../places/repositories/places.repository.js';
import {
  findChains,
  type BusinessGroup,
} from '../../places/services/business-grouping.js';
import { SiteAnalysisService } from '../../site-analysis/services/site-analysis.service.js';
import { siteDomain } from '../../site-analysis/services/site-domain.js';
import {
  avoidedTypes,
  resolveAreas,
  resolveNiches,
  type QueryKey,
  type ResolvedArea,
  type SearchAreaInput,
} from '../catalog/search-catalog.js';
import { CoverageService } from '../coverage/coverage.service.js';
import {
  EnrichmentService,
  type EnrichmentStep,
} from '../enrichment/enrichment.service.js';
import { DeliveryQueries } from '../repositories/delivery.queries.js';
import {
  SearchInputsRepository,
  type SearchInputs,
} from '../repositories/search-inputs.repository.js';
import {
  SearchRunsRepository,
  type CandidateRecord,
} from '../repositories/search-runs.repository.js';
import { aiCostUsd } from '../../scoring/ai-pricing.js';
import { LeadScorer, type AiScore } from '../scoring/lead-scorer.js';
import { candidateBusinesses, toListing } from '../selection/grouping.js';
import { ProgressWriter } from './progress-writer.js';
import type { RunProgress } from './run-progress.js';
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
  /** the search grows from the centre through these radii, km, and stops once it has enough */
  ringsKm: [2, 5, 10, 20, 35, 50],
} as const;

/** Radii (m) the search goes through for an area of this radius: the rings below it, then the area itself. */
export function ringRadii(maxRadiusM: number): number[] {
  const rings = PIPELINE.ringsKm
    .map((km) => km * 1000)
    .filter((m) => m < maxRadiusM);
  return [...rings, maxRadiusM];
}

/** The run could not start for a reason the user can fix. */
class RunInputError extends Error {}

interface RankedBusiness {
  group: BusinessGroup;
  primary: Place;
  score: number;
  rank: number;
}

/** The pool after the filters: businesses best first, and why each place was dropped (null = kept). */
interface Selection {
  businesses: RankedBusiness[];
  reasons: Map<string, RejectReason | null>;
  /** places of the pool whose paid data we have */
  withData: number;
}

/** What the stages of one run share. */
interface RunContext {
  run: SearchRun;
  inputs: SearchInputs;
  areas: ResolvedArea[];
  queryKeys: QueryKey[];
  progress: RunProgress;
  writer: ProgressWriter;
  budget: PlacesBudget;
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
    const budget = new PlacesBudget(
      placesConfig.paidEnabled,
      placesConfig.maxUsdPerRun,
    );
    const writer = new ProgressWriter(
      () => this.runs.setProgress(runId, progress, budget.spentUsd),
      (error) =>
        this.logger.warn(`Run ${runId}: progress not saved: ${error.message}`),
      PIPELINE.progressSaveMs,
    );

    try {
      const inputs = await this.inputs.load(run.ownerId);
      if (!inputs?.profile.completedAt)
        throw new RunInputError('Finish onboarding before searching');
      const niches = resolveNiches(inputs.profile.industries);
      const { areas, unknown } = resolveAreas(
        inputs.profile.areas as unknown as SearchAreaInput[],
      );
      progress.unsupportedNiches = niches.unsupported;
      progress.unknownAreas = unknown.map((a) => `${a.city}, ${a.region}`);
      if (niches.queryKeys.size === 0)
        throw new RunInputError(
          'None of the chosen industries can be searched on Google Maps',
        );
      if (areas.length === 0)
        throw new RunInputError('None of the chosen areas is known');
      await writer.save();
      const ctx: RunContext = {
        run,
        inputs,
        areas,
        queryKeys: [...niches.queryKeys.keys()],
        progress,
        writer,
        budget,
      };

      // 1–2. coverage (free) and data buying, ring by ring
      const { poolIds, selection } = await this.collectCandidates(ctx);
      progress.stage = 'selection';
      await writer.save();

      // 3. website analysis of the top businesses, then select again with what the sites tell
      progress.stage = 'sites';
      await writer.save();
      const top = selection.businesses.slice(
        0,
        run.requested * PIPELINE.siteAnalysisFactor,
      );
      const siteMap = await this.analyzeSites(top, progress);
      const withSites = await this.select(
        top.flatMap((b) => b.group.listings.map((l) => l.id)),
        inputs,
        areas,
        siteMap,
      );
      let ranked = withSites.businesses;
      let aiScores = new Map<string, AiScore>();

      // 4. AI scoring of the best, if the scoring service is configured
      if (this.scorer.isEnabled() && ranked.length > 0) {
        progress.stage = 'scoring';
        await writer.save();
        const scored = await this.applyAiScores(
          runId,
          ranked,
          inputs,
          siteMap,
          run.requested * PIPELINE.aiScoringFactor,
          withSites.reasons,
        );
        ranked = scored.ranked;
        aiScores = scored.scores;
        progress.aiScored = scored.scores.size;
      }

      // 5. delivery within the quota
      progress.stage = 'delivery';
      await writer.save();
      const delivered = await this.delivery.deliver(
        run.ownerId,
        runId,
        ranked.map((b) => ({
          primaryId: b.primary.id,
          placeIds: b.group.listings.map((l) => l.id),
        })),
        run.requested,
      );

      await this.runs.saveCandidates(
        runId,
        this.candidateRecords(poolIds, selection, withSites, ranked, aiScores),
      );
      progress.stage = 'done';
      await writer.save();
      await this.runs.finish(
        runId,
        delivered.length >= run.requested ? 'done' : 'exhausted',
      );
      this.logger.log(
        `Run ${runId}: delivered ${delivered.length}/${run.requested}, spent ~$${budget.spentUsd.toFixed(3)}`,
      );
    } catch (error) {
      await writer.save().catch(() => undefined);
      await this.runs.finish(
        runId,
        'failed',
        error instanceof Error ? error.message : String(error),
      );
      if (!(error instanceof RunInputError)) throw error;
    }
  }

  /**
   * Grows the search from each area's centre, ring by ring: collects the ids
   * of a ring (free), buys data for its new places, and stops at the first
   * ring that gives enough candidates.
   */
  private async collectCandidates(
    ctx: RunContext,
  ): Promise<{ poolIds: string[]; selection: Selection }> {
    const { run, areas, progress, writer } = ctx;
    const pool = new Set<string>();
    // totals of the sweeps already finished; the sweep in flight reports on top of them
    const swept = { cellsVisited: 0, cellsSwept: 0, freeRequests: 0 };
    const target = run.requested * PIPELINE.overfetch;
    let selection = await this.select([], ctx.inputs, areas);

    for (const radiusM of ringRadii(Math.max(...areas.map((a) => a.radiusM)))) {
      progress.stage = 'coverage';
      progress.radiusKm = radiusM / 1000;
      await writer.flush();
      for (const area of areas) {
        const ring = {
          center: area.center,
          radiusM: Math.min(radiusM, area.radiusM),
        };
        for (const queryKey of ctx.queryKeys) {
          const result = await this.coverage.collect(
            queryKey,
            ring,
            run.id,
            (p) => {
              progress.cellsVisited = swept.cellsVisited + p.cellsVisited;
              progress.cellsSwept = swept.cellsSwept + p.cellsSwept;
              progress.freeRequests = swept.freeRequests + p.requests;
              progress.placesFound = pool.size + p.placesFound;
              writer.saveSoon();
            },
          );
          for (const id of result.placeIds) pool.add(id);
          swept.cellsVisited += result.cellsVisited;
          swept.cellsSwept += result.cellsSwept;
          swept.freeRequests += result.requests;
          progress.placesFound = pool.size;
          await writer.flush();
        }
      }

      progress.stage = 'enrichment';
      await writer.save();
      selection = await this.buyData(ctx, [...pool], target);
      if (selection.businesses.length >= target) break;
    }
    return { poolIds: [...pool], selection };
  }

  /** Buys data for the places we don't know yet, best value first, until there are `target` candidates. */
  private async buyData(
    ctx: RunContext,
    ids: readonly string[],
    target: number,
  ): Promise<Selection> {
    const { inputs, areas, progress } = ctx;
    let selection = await this.select(ids, inputs, areas);
    const report = () => {
      progress.placesWithData = selection.withData;
      progress.candidates = selection.businesses.length;
    };
    // once buying has stopped (paid calls off, budget, monthly cap) later rings don't try again
    const steps: EnrichmentStep[] = progress.paidStoppedBy
      ? []
      : await this.enrichment.plan(ids);
    while (
      selection.businesses.length < target &&
      steps.length > 0 &&
      !progress.paidStoppedBy
    ) {
      const batch = await this.enrichment.runBatch(
        steps,
        ctx.budget,
        PIPELINE.enrichmentBatchSteps,
      );
      if (batch.stoppedBy) progress.paidStoppedBy = batch.stoppedBy;
      selection = await this.select(ids, inputs, areas);
      report();
      await ctx.writer.save();
      if (batch.enriched === 0 && !batch.stoppedBy) break;
    }
    report();
    return selection;
  }

  /** Analyses the businesses' websites; the result is keyed by the primary listing's place id. */
  private async analyzeSites(
    businesses: readonly RankedBusiness[],
    progress: RunProgress,
  ): Promise<Map<string, SiteAnalysis>> {
    const websites = businesses
      .map((b) => b.primary.website)
      .filter((w): w is string => !!w);
    const byDomain = await this.sites.analyzeMany(websites);
    progress.sitesAnalyzed = byDomain.size;
    const byPlace = new Map<string, SiteAnalysis>();
    for (const { primary } of businesses) {
      const domain = primary.website ? siteDomain(primary.website) : null;
      const site = domain ? byDomain.get(domain) : undefined;
      if (site) byPlace.set(primary.id, site);
    }
    return byPlace;
  }

  /** Filters the places and groups the survivors into ranked businesses. */
  private async select(
    ids: readonly string[],
    inputs: SearchInputs,
    areas: SelectionContext['areas'],
    sites?: ReadonlyMap<string, SiteAnalysis>,
  ): Promise<Selection> {
    const { profile } = inputs;
    const places = await this.places.findByIds(ids);
    const enterprise = places.filter((p) => p.dataTier === 'enterprise');
    const domains = [
      ...new Set(
        enterprise.map((p) => p.domain).filter((d): d is string => !!d),
      ),
    ];
    const chainDomains = new Set(
      findChains((await this.places.findByDomains(domains)).map(toListing)).map(
        (c) => c.domain,
      ),
    );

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
    const { groups, seenBusinessIds } = candidateBusinesses(
      passing,
      inputs.seenPlaces,
    );
    for (const id of seenBusinessIds) reasons.set(id, 'already_seen_business');

    const businesses = groups
      .map((group) => {
        const primary = byId.get(group.primary.id)!;
        const score = codeScore(primary, ctx);
        return {
          group,
          primary,
          score,
          rank: rankOf(score, primary.timesShown),
        };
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
      head.map((b) => ({
        place: b.primary,
        site: sites.get(b.primary.id) ?? null,
      })),
    );
    if (usage) {
      const cost = aiCostUsd(usage);
      if (cost === null)
        this.logger.warn(
          `No price for AI model ${usage.model}; its spend is recorded as $0`,
        );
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
        const score =
          ai == null
            ? b.score
            : (1 - PIPELINE.aiWeight) * b.score +
              PIPELINE.aiWeight * (ai / 100);
        return { ...b, score, rank: rankOf(score, b.primary.timesShown) };
      })
      .sort((a, b) => b.rank - a.rank);
    return { ranked: [...rescored, ...ranked.slice(limit)], scores };
  }

  private candidateRecords(
    poolIds: readonly string[],
    first: Selection,
    final: Selection,
    ranked: readonly RankedBusiness[],
    ai: ReadonlyMap<string, AiScore>,
  ): CandidateRecord[] {
    // later lists win: `ranked` carries the scores after the AI re-ranking
    const scored = new Map<string, RankedBusiness>();
    for (const b of [...first.businesses, ...final.businesses, ...ranked])
      scored.set(b.primary.id, b);
    return poolIds.map((placeId) => {
      const reason = final.reasons.has(placeId)
        ? final.reasons.get(placeId)!
        : (first.reasons.get(placeId) ?? null);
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
