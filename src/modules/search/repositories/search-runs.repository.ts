import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import { Prisma, type Place, type SearchRun } from '../../../generated/prisma/client.js';
import type { SearchRunStatus } from '../../../generated/prisma/enums.js';
import { groupBusinesses } from '../../places/services/business-grouping.js';
import { toListing } from '../selection/grouping.js';

export interface RunProgress {
  stage: 'queued' | 'coverage' | 'enrichment' | 'selection' | 'sites' | 'scoring' | 'delivery' | 'done';
  cellsVisited?: number;
  cellsSwept?: number;
  freeRequests?: number;
  placesFound?: number;
  placesWithData?: number;
  candidates?: number;
  sitesAnalyzed?: number;
  /** businesses the AI scoring service rated */
  aiScored?: number;
  /** set when paid data could not be bought (disabled or budget) */
  paidStoppedBy?: 'paid_disabled' | 'budget';
  /** niches or areas we could not search */
  unsupportedNiches?: string[];
  unknownAreas?: string[];
}

export interface CandidateRecord {
  placeId: string;
  rejectReason: string | null;
  score: number | null;
  rank: number | null;
  aiScore: number | null;
  aiVerdict: string | null;
  aiReasons: string[];
}

@Injectable()
export class SearchRunsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(ownerId: string, requested: number): Promise<SearchRun> {
    return this.prisma.searchRun.create({
      data: { ownerId, requested, progress: { stage: 'queued' } satisfies RunProgress },
    });
  }

  findById(id: string): Promise<SearchRun | null> {
    return this.prisma.searchRun.findUnique({ where: { id } });
  }

  findOwned(id: string, ownerId: string): Promise<SearchRun | null> {
    return this.prisma.searchRun.findFirst({ where: { id, ownerId } });
  }

  listOwned(ownerId: string, take = 20): Promise<SearchRun[]> {
    return this.prisma.searchRun.findMany({ where: { ownerId }, orderBy: { createdAt: 'desc' }, take });
  }

  findActive(ownerId: string): Promise<SearchRun | null> {
    return this.prisma.searchRun.findFirst({ where: { ownerId, status: { in: ['queued', 'running'] } } });
  }

  async start(id: string): Promise<void> {
    await this.prisma.searchRun.update({ where: { id }, data: { status: 'running', startedAt: new Date() } });
  }

  async setProgress(id: string, progress: RunProgress, costUsd?: number): Promise<void> {
    await this.prisma.searchRun.update({
      where: { id },
      data: { progress: progress as unknown as Prisma.InputJsonValue, ...(costUsd !== undefined && { costUsd }) },
    });
  }

  async recordAiUsage(id: string, usage: { model: string; inputTokens: number; outputTokens: number }, costUsd: number): Promise<void> {
    await this.prisma.searchRun.update({
      where: { id },
      data: { aiModel: usage.model, aiInputTokens: usage.inputTokens, aiOutputTokens: usage.outputTokens, aiCostUsd: costUsd },
    });
  }

  /** AI results the run saved for these places. */
  aiResults(runId: string, placeIds: readonly string[]) {
    return this.prisma.runCandidate.findMany({
      where: { runId, placeId: { in: [...placeIds] } },
      select: { placeId: true, rank: true, aiScore: true, aiVerdict: true, aiReasons: true },
    });
  }

  async finish(id: string, status: Extract<SearchRunStatus, 'done' | 'exhausted' | 'failed'>, error?: string): Promise<void> {
    await this.prisma.searchRun.update({
      where: { id },
      data: { status, finishedAt: new Date(), ...(error !== undefined && { error: error.slice(0, 1000) }) },
    });
  }

  async saveCandidates(runId: string, candidates: readonly CandidateRecord[]): Promise<void> {
    if (candidates.length === 0) return;
    await this.prisma.$transaction([
      this.prisma.runCandidate.deleteMany({ where: { runId } }),
      this.prisma.runCandidate.createMany({ data: candidates.map((c) => ({ runId, ...c })) }),
    ]);
  }

  /** Businesses delivered by the run (primary listings), with their other listings. */
  async deliveredPlaces(runId: string): Promise<{ place: Place; duplicates: Place[] }[]> {
    const rows = await this.prisma.ownerPlace.findMany({
      where: { runId },
      include: { place: true },
      orderBy: { createdAt: 'asc' },
    });
    // regroup the run's listings the same way delivery grouped them
    const byId = new Map(rows.map((r) => [r.placeId, r]));
    const groups = groupBusinesses(rows.map((r) => toListing(r.place)));
    const result: { place: Place; duplicates: Place[] }[] = [];
    for (const group of groups) {
      const primary = group.listings.map((l) => byId.get(l.id)!).find((r) => r.primary);
      if (!primary) continue;
      result.push({
        place: primary.place,
        duplicates: group.listings.filter((l) => l.id !== primary.placeId).map((l) => byId.get(l.id)!.place),
      });
    }
    return result;
  }
}
