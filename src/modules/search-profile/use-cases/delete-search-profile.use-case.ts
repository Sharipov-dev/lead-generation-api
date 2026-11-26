import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import { SearchProfilesRepository } from '../repositories/search-profiles.repository.js';

/** Resets onboarding: deletes the profile together with its exclusions. */
@Injectable()
export class DeleteSearchProfileUseCase {
  constructor(private readonly profiles: SearchProfilesRepository) {}

  async execute(authUser: AuthUser): Promise<void> {
    const deleted = await this.profiles.deleteByUserId(authUser.id);
    if (!deleted) throw new NotFoundException('Search profile not found');
  }
}
