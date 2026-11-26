import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { SearchProfile } from '../../../generated/prisma/client.js';
import { SearchProfilesRepository } from '../repositories/search-profiles.repository.js';

@Injectable()
export class GetSearchProfileUseCase {
  constructor(private readonly profiles: SearchProfilesRepository) {}

  async execute(authUser: AuthUser): Promise<SearchProfile> {
    const profile = await this.profiles.findByUserId(authUser.id);
    if (!profile) throw new NotFoundException('Search profile not found');
    return profile;
  }
}
