import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { CellStatus } from '../../../generated/prisma/enums.js';

export interface CellRow {
  status: CellStatus;
  placeCount: number;
  sweptAt: Date;
  leaseUntil: Date | null;
  leaseOwner: string | null;
}

/** A cell row inserted by a claim but never swept carries this date. */
export const NEVER_SWEPT = new Date(0);

/** Coverage cells and their place ids (raw SQL: leases and bulk upserts). */
@Injectable()
export class SearchCellsQueries {
  constructor(private readonly prisma: PrismaService) {}

  async find(queryKey: string, quadkey: string): Promise<CellRow | null> {
    const rows = await this.prisma.$queryRaw<CellRow[]>`
      SELECT status, place_count AS "placeCount", swept_at AS "sweptAt",
             lease_until AS "leaseUntil", lease_owner AS "leaseOwner"
      FROM search_cells
      WHERE query_key = ${queryKey} AND quadkey = ${quadkey}
    `;
    return rows[0] ?? null;
  }

  /**
   * Takes the cell for sweeping until `leaseUntil`. Succeeds if nobody holds a
   * live lease on it (or we already do); creates the row if it doesn't exist.
   */
  async claim(
    queryKey: string,
    quadkey: string,
    owner: string,
    now: Date,
    leaseUntil: Date,
  ): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ ok: number }[]>`
      INSERT INTO search_cells (query_key, quadkey, status, place_count, swept_at, lease_until, lease_owner)
      VALUES (${queryKey}, ${quadkey}, 'complete', 0, ${NEVER_SWEPT}, ${leaseUntil}, ${owner})
      ON CONFLICT (query_key, quadkey) DO UPDATE
        SET lease_until = EXCLUDED.lease_until, lease_owner = EXCLUDED.lease_owner
        WHERE search_cells.lease_until IS NULL
           OR search_cells.lease_until < ${now}
           OR search_cells.lease_owner = EXCLUDED.lease_owner
      RETURNING 1 AS ok
    `;
    return rows.length > 0;
  }

  /** Stores a sweep result and releases our lease, in one transaction. */
  async saveSweep(
    queryKey: string,
    quadkey: string,
    owner: string,
    status: CellStatus,
    placeIds: string[],
    sweptAt: Date,
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.$executeRaw`
        UPDATE search_cells
        SET status = ${status}::cell_status, place_count = ${placeIds.length}, swept_at = ${sweptAt},
            lease_until = NULL, lease_owner = NULL
        WHERE query_key = ${queryKey} AND quadkey = ${quadkey} AND lease_owner = ${owner}
      `,
      this.prisma.$executeRaw`
        INSERT INTO cell_places (query_key, quadkey, place_id, first_seen_at, last_seen_at)
        SELECT ${queryKey}, ${quadkey}, id, ${sweptAt}, ${sweptAt} FROM unnest(${placeIds}::text[]) AS id
        ON CONFLICT (query_key, quadkey, place_id) DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at
      `,
      // ids are created bare; their data is bought later, only when needed
      this.prisma.$executeRaw`
        INSERT INTO places (id, data_tier, created_at, updated_at)
        SELECT id, 'ids', ${sweptAt}, ${sweptAt} FROM unnest(${placeIds}::text[]) AS id
        ON CONFLICT (id) DO NOTHING
      `,
    ]);
  }

  async release(
    queryKey: string,
    quadkey: string,
    owner: string,
  ): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE search_cells SET lease_until = NULL, lease_owner = NULL
      WHERE query_key = ${queryKey} AND quadkey = ${quadkey} AND lease_owner = ${owner}
    `;
  }

  async placeIds(queryKey: string, quadkey: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ placeId: string }[]>`
      SELECT place_id AS "placeId" FROM cell_places WHERE query_key = ${queryKey} AND quadkey = ${quadkey}
    `;
    return rows.map((r) => r.placeId);
  }
}
