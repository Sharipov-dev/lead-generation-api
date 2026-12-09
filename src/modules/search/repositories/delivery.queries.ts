import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';

/** Default monthly quota until subscription plans exist (stage 6). */
const DEFAULT_MONTHLY_LIMIT = 100;

export interface QuotaState {
  monthlyLimit: number;
  used: number;
  remaining: number;
  periodStart: Date;
}

/** A business to deliver: the listing shown to the user and all its listings. */
export interface DeliveryGroup {
  primaryId: string;
  placeIds: string[];
}

function monthStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/**
 * Quota and delivery. Delivery records what the user was shown and charges
 * the quota in one transaction, with the quota row locked, so parallel runs
 * can't overspend it and a business is never charged twice.
 */
@Injectable()
export class DeliveryQueries {
  constructor(private readonly prisma: PrismaService) {}

  async quota(userId: string, now = new Date()): Promise<QuotaState> {
    const row = await this.prisma.placeQuota.findUnique({ where: { userId } });
    const period = monthStart(now);
    if (!row)
      return {
        monthlyLimit: DEFAULT_MONTHLY_LIMIT,
        used: 0,
        remaining: DEFAULT_MONTHLY_LIMIT,
        periodStart: period,
      };
    const used = row.periodStart < period ? 0 : row.used;
    return {
      monthlyLimit: row.monthlyLimit,
      used,
      remaining: Math.max(0, row.monthlyLimit - used),
      periodStart: period,
    };
  }

  /**
   * Delivers groups in order until `maxCount` businesses or the quota run out.
   * Returns the primary place ids delivered.
   */
  async deliver(
    ownerId: string,
    runId: string,
    groups: readonly DeliveryGroup[],
    maxCount: number,
    now = new Date(),
  ): Promise<string[]> {
    const period = monthStart(now);
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO place_quotas (user_id, monthly_limit, used, period_start, updated_at)
        VALUES (${ownerId}::uuid, ${DEFAULT_MONTHLY_LIMIT}, 0, ${period}::date, ${now})
        ON CONFLICT (user_id) DO NOTHING
      `;
      const [quota] = await tx.$queryRaw<
        { monthlyLimit: number; used: number; periodStart: Date }[]
      >`
        SELECT monthly_limit AS "monthlyLimit", used, period_start AS "periodStart"
        FROM place_quotas WHERE user_id = ${ownerId}::uuid FOR UPDATE
      `;
      const used = quota.periodStart < period ? 0 : quota.used;
      let allowed = Math.max(0, Math.min(maxCount, quota.monthlyLimit - used));

      const delivered: string[] = [];
      for (const group of groups) {
        if (allowed === 0) break;
        // the primary listing first: if another run already showed it, skip the business
        const inserted = await tx.$executeRaw`
          INSERT INTO owner_places (owner_id, place_id, status, run_id, "primary", created_at, updated_at)
          VALUES (${ownerId}::uuid, ${group.primaryId}, 'shown', ${runId}::uuid, true, ${now}, ${now})
          ON CONFLICT (owner_id, place_id) DO NOTHING
        `;
        if (inserted === 0) continue;
        const others = group.placeIds.filter((id) => id !== group.primaryId);
        if (others.length > 0) {
          await tx.$executeRaw`
            INSERT INTO owner_places (owner_id, place_id, status, run_id, "primary", created_at, updated_at)
            SELECT ${ownerId}::uuid, id, 'shown', ${runId}::uuid, false, ${now}, ${now} FROM unnest(${others}::text[]) AS id
            ON CONFLICT (owner_id, place_id) DO NOTHING
          `;
        }
        delivered.push(group.primaryId);
        allowed--;
      }

      if (delivered.length > 0) {
        await tx.$executeRaw`UPDATE places SET times_shown = times_shown + 1 WHERE id = ANY(${delivered}::text[])`;
      }
      await tx.$executeRaw`
        UPDATE place_quotas
        SET used = ${used + delivered.length}, period_start = ${period}::date, updated_at = ${now}
        WHERE user_id = ${ownerId}::uuid
      `;
      await tx.$executeRaw`UPDATE search_runs SET delivered = delivered + ${delivered.length} WHERE id = ${runId}::uuid`;
      return delivered;
    });
  }
}
