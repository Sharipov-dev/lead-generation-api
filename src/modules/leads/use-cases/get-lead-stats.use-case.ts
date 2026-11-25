import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  LeadsQueries,
  type LeadStatusCount,
} from '../repositories/leads.queries.js';

@Injectable()
export class GetLeadStatsUseCase {
  constructor(private readonly queries: LeadsQueries) {}

  async execute(
    authUser: AuthUser,
  ): Promise<{ total: number; byStatus: LeadStatusCount[] }> {
    const byStatus = await this.queries.countByStatus(authUser.id);
    const total = byStatus.reduce((sum, row) => sum + row.count, 0);
    return { total, byStatus };
  }
}
