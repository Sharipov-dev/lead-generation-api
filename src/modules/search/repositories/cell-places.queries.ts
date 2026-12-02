import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';

export interface CellOfPlace {
  placeId: string;
  queryKey: string;
  quadkey: string;
  /** how many places that cell returned */
  placeCount: number;
}

@Injectable()
export class CellPlacesQueries {
  constructor(private readonly prisma: PrismaService) {}

  /** Every cell that returned one of these places. */
  cellsOf(placeIds: readonly string[]): Promise<CellOfPlace[]> {
    if (placeIds.length === 0) return Promise.resolve([]);
    return this.prisma.$queryRaw<CellOfPlace[]>`
      SELECT cp.place_id AS "placeId", cp.query_key AS "queryKey", cp.quadkey, c.place_count AS "placeCount"
      FROM cell_places cp
      JOIN search_cells c ON c.query_key = cp.query_key AND c.quadkey = cp.quadkey
      WHERE cp.place_id = ANY(${[...placeIds]}::text[])
    `;
  }
}
