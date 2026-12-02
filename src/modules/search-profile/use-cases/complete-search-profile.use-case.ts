import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { SearchProfile } from '../../../generated/prisma/client.js';
import { ONBOARDING_STEPS } from '../dto/search-profile.enums.js';
import { SearchProfilesRepository } from '../repositories/search-profiles.repository.js';

@Injectable()
export class CompleteSearchProfileUseCase {
  constructor(private readonly profiles: SearchProfilesRepository) {}

  async execute(authUser: AuthUser): Promise<SearchProfile> {
    const profile = await this.profiles.findByUserId(authUser.id);
    if (!profile) throw new NotFoundException('Search profile not found');

    // currentStep reaches 7 once steps 1–6 are saved (step 7 is optional)
    if (profile.currentStep < ONBOARDING_STEPS) {
      throw new BadRequestException(
        `Finish onboarding steps 1–6 first (next step: ${profile.currentStep})`,
      );
    }
    // "anywhere" was removed: a profile must name at least one concrete area
    if (!Array.isArray(profile.areas) || profile.areas.length === 0) {
      throw new BadRequestException('Pick at least one area (step 3)');
    }
    return this.profiles.markCompleted(authUser.id);
  }
}
