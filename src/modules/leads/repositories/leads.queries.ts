import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { LeadStatus } from '../../../generated/prisma/enums.js';

export interface LeadStatusCount {
  status: LeadStatus;
  count: number;
}

/** Raw SQL queries ($queryRaw) — analytics, reports, anything awkward in the Prisma API. */
@Injectable()
export class LeadsQueries {
  constructor(private readonly prisma: PrismaService) {}

  async countByStatus(ownerId: string): Promise<LeadStatusCount[]> {
    const rows = await this.prisma.$queryRaw<
      { status: LeadStatus; count: bigint }[]
    >`
      SELECT status, COUNT(*)::bigint AS count
      FROM leads
      WHERE owner_id = ${ownerId}::uuid
      GROUP BY status
      ORDER BY status
    `;
    return rows.map((r) => ({ status: r.status, count: Number(r.count) }));
  }
}
