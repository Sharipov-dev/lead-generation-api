import { Injectable, Logger } from '@nestjs/common';
import {
  BudgetExceededError,
  PaidCallsDisabledError,
  type PlacesBudget,
} from '../../places/api/places-budget.js';
import { MonthlyPaidCapReachedError } from '../../places/api/places-paid-quota.js';
import { PlacesClient } from '../../places/api/places.client.js';
import {
  MAX_PAGES,
  PAGE_SIZE,
  PLACES_PRICE_USD,
} from '../../places/api/places.types.js';
import { PlacesRepository } from '../../places/repositories/places.repository.js';
import { queryFor, type QueryKey } from '../catalog/search-catalog.js';
import { tileRect } from '../geo/tiles.js';
import type { PaidStopReason } from '../pipeline/run-progress.js';
import {
  CellPlacesQueries,
  type CellOfPlace,
} from '../repositories/cell-places.queries.js';

/** One purchase: refetch a whole cell with all fields, or one place's details. */
export type EnrichmentStep =
  | {
      kind: 'cell';
      queryKey: QueryKey;
      quadkey: string;
      placeCount: number;
      placeIds: string[];
      costUsd: number;
    }
  | { kind: 'details'; placeId: string; costUsd: number };

/**
 * Cheapest way to buy data for unknown places. A place is assigned to the
 * smallest cell that returned it. Refetching a cell costs one Text Search
 * Enterprise request per page of 20 (and also returns places we already know);
 * Place Details costs per place. For each cell we take whichever is cheaper,
 * so a cell with one new place is bought with Details, a cell with many with Text Search.
 * Steps are ordered by places per dollar, best first.
 */
export function planEnrichment(
  unknown: readonly string[],
  cellsOf: readonly CellOfPlace[],
): EnrichmentStep[] {
  const unknownSet = new Set(unknown);
  const best = new Map<string, CellOfPlace>();
  for (const c of cellsOf) {
    if (!unknownSet.has(c.placeId)) continue;
    const cur = best.get(c.placeId);
    if (
      !cur ||
      c.quadkey.length > cur.quadkey.length ||
      (c.quadkey.length === cur.quadkey.length && c.placeCount < cur.placeCount)
    ) {
      best.set(c.placeId, c);
    }
  }

  const byCell = new Map<string, { cell: CellOfPlace; ids: string[] }>();
  for (const [placeId, cell] of best) {
    const key = `${cell.queryKey}|${cell.quadkey}`;
    const entry = byCell.get(key) ?? { cell, ids: [] };
    entry.ids.push(placeId);
    byCell.set(key, entry);
  }

  const steps: EnrichmentStep[] = [];
  for (const { cell, ids } of byCell.values()) {
    const pages = Math.min(
      MAX_PAGES,
      Math.max(1, Math.ceil(cell.placeCount / PAGE_SIZE)),
    );
    const cellCost = pages * PLACES_PRICE_USD.textSearchEnterprise;
    const detailsCost = ids.length * PLACES_PRICE_USD.placeDetailsEnterprise;
    if (ids.length >= 2 && cellCost < detailsCost) {
      steps.push({
        kind: 'cell',
        queryKey: cell.queryKey as QueryKey,
        quadkey: cell.quadkey,
        placeCount: cell.placeCount,
        placeIds: ids,
        costUsd: cellCost,
      });
    } else {
      for (const placeId of ids)
        steps.push({
          kind: 'details',
          placeId,
          costUsd: PLACES_PRICE_USD.placeDetailsEnterprise,
        });
    }
  }
  // a place no cell returned has nothing to refetch: buy it by its id
  for (const id of unknown)
    if (!best.has(id))
      steps.push({
        kind: 'details',
        placeId: id,
        costUsd: PLACES_PRICE_USD.placeDetailsEnterprise,
      });

  const perDollar = (s: EnrichmentStep) =>
    (s.kind === 'cell' ? s.placeIds.length : 1) / s.costUsd;
  return steps.sort((a, b) => perDollar(b) - perDollar(a));
}

export interface EnrichmentBatchResult {
  /** places whose data we now have */
  enriched: number;
  /** USD spent in this batch (list prices) */
  spentUsd: number;
  /** why buying stopped, if it did */
  stoppedBy: PaidStopReason | null;
}

/** The reason an error means "stop buying, go on with what we have"; null for any other error. */
function stopReason(error: unknown): PaidStopReason | null {
  if (error instanceof PaidCallsDisabledError) return 'paid_disabled';
  if (error instanceof BudgetExceededError) return 'budget';
  if (error instanceof MonthlyPaidCapReachedError) return 'monthly_cap';
  return null;
}

/** Buys place data only for places we don't know yet, a batch at a time. */
@Injectable()
export class EnrichmentService {
  private readonly logger = new Logger(EnrichmentService.name);

  constructor(
    private readonly places: PlacesClient,
    private readonly repo: PlacesRepository,
    private readonly cellPlaces: CellPlacesQueries,
  ) {}

  async plan(candidateIds: readonly string[]): Promise<EnrichmentStep[]> {
    const unknown = await this.repo.unknownIds(candidateIds);
    if (unknown.length === 0) return [];
    return planEnrichment(unknown, await this.cellPlaces.cellsOf(unknown));
  }

  /** Executes up to `maxSteps` steps; steps whose places became known meanwhile are skipped. */
  async runBatch(
    steps: EnrichmentStep[],
    budget: PlacesBudget,
    maxSteps: number,
  ): Promise<EnrichmentBatchResult> {
    const before = budget.spentUsd;
    let enriched = 0;
    let done = 0;
    while (steps.length > 0 && done < maxSteps) {
      const step = steps[0];
      try {
        if (step.kind === 'details') {
          if ((await this.repo.unknownIds([step.placeId])).length === 0) {
            steps.shift();
            continue;
          }
          const place = await this.places.details(step.placeId, budget);
          if (place) {
            await this.repo.saveEnterprise([place]);
            enriched++;
          }
        } else {
          const stillUnknown = new Set(
            await this.repo.unknownIds(step.placeIds),
          );
          if (stillUnknown.size === 0) {
            steps.shift();
            continue;
          }
          enriched += await this.buyCell(step, stillUnknown, budget);
        }
        steps.shift();
        done++;
      } catch (error) {
        const stoppedBy = stopReason(error);
        if (!stoppedBy) throw error;
        return { enriched, spentUsd: budget.spentUsd - before, stoppedBy };
      }
    }
    return { enriched, spentUsd: budget.spentUsd - before, stoppedBy: null };
  }

  /** Pages through the cell with all fields until every wanted place is found. */
  private async buyCell(
    step: Extract<EnrichmentStep, { kind: 'cell' }>,
    wanted: Set<string>,
    budget: PlacesBudget,
  ): Promise<number> {
    const query = queryFor(step.queryKey);
    const rect = tileRect(step.quadkey);
    let found = 0;
    let pageToken: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const result = await this.places.searchEnterprise(
        query,
        rect,
        budget,
        pageToken,
      );
      await this.repo.saveEnterprise(result.places);
      for (const p of result.places) if (wanted.delete(p.id)) found++;
      pageToken = result.nextPageToken;
      if (wanted.size === 0 || !pageToken) break;
    }
    if (wanted.size > 0)
      this.logger.debug(
        `${wanted.size} places of ${step.quadkey} did not come back; they stay unknown`,
      );
    return found;
  }
}
