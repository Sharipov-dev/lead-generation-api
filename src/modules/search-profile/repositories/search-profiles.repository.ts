import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  Prisma,
  SearchProfile,
} from '../../../generated/prisma/client.js';
import { ONBOARDING_STEPS } from '../dto/search-profile.enums.js';

@Injectable()
export class SearchProfilesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByUserId(userId: string): Promise<SearchProfile | null> {
    return this.prisma.searchProfile.findUnique({ where: { userId } });
  }

  /**
   * Returns the user's profile, creating an empty one (column defaults) if missing.
   * INSERT ... ON CONFLICT DO NOTHING keeps concurrent first saves safe.
   */
  async ensure(userId: string): Promise<SearchProfile> {
    await this.prisma.searchProfile.createMany({
      data: { userId },
      skipDuplicates: true,
    });
    return this.prisma.searchProfile.findUniqueOrThrow({ where: { userId } });
  }

  /**
   * Saves one onboarding step's fields and advances `current_step` to the next
   * step (never backwards, max 7) — atomically, in one transaction.
   */
  async saveStep(
    userId: string,
    step: number,
    data: Prisma.SearchProfileUpdateInput,
  ): Promise<SearchProfile> {
    const next = Math.min(step + 1, ONBOARDING_STEPS);

    const [, profile] = await this.prisma.$transaction([
      this.prisma.$executeRaw`
        UPDATE search_profiles
        SET current_step = GREATEST(current_step, ${next})
        WHERE user_id = ${userId}::uuid
      `,
      this.prisma.searchProfile.update({ where: { userId }, data }),
    ]);
    return profile;
  }

  /** Sets completed_at once; repeated calls keep the first timestamp. */
  async markCompleted(userId: string): Promise<SearchProfile> {
    await this.prisma.searchProfile.updateMany({
      where: { userId, completedAt: null },
      data: { completedAt: new Date() },
    });
    return this.prisma.searchProfile.findUniqueOrThrow({ where: { userId } });
  }

  /** Deletes the profile and (cascade) its exclusions. Returns false if none. */
  async deleteByUserId(userId: string): Promise<boolean> {
    const { count } = await this.prisma.searchProfile.deleteMany({
      where: { userId },
    });
    return count > 0;
  }
}
