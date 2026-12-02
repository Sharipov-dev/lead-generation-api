import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type {
  Prisma,
  SearchProfile,
} from '../../../generated/prisma/client.js';
import type { SaveStepDto } from '../dto/save-step.dto.js';
import { SearchProfilesRepository } from '../repositories/search-profiles.repository.js';

/** Empty / missing optional text → null, so a cleared field is stored as cleared. */
const text = (value: string | undefined): string | null => value || null;

/**
 * Saves one onboarding step. Creates the profile on the first saved step,
 * writes that step's fields and advances `currentStep`.
 */
@Injectable()
export class SaveSearchProfileStepUseCase {
  constructor(private readonly profiles: SearchProfilesRepository) {}

  async execute(authUser: AuthUser, dto: SaveStepDto): Promise<SearchProfile> {
    await this.profiles.ensure(authUser.id);
    return this.profiles.saveStep(authUser.id, dto.step, this.toPatch(dto));
  }

  /** Maps a step payload to the columns of that screen. */
  toPatch(dto: SaveStepDto): Prisma.SearchProfileUpdateInput {
    switch (dto.step) {
      case 1:
        return {
          website: text(dto.data.website),
          filledFromSite: dto.data.filledFromSite,
          services: dto.data.services,
          otherService: dto.data.services.includes('other')
            ? text(dto.data.otherService)
            : null,
          offer: text(dto.data.offer),
          price: dto.data.price ?? null,
        };
      case 2:
        return {
          industries: dto.data.industries,
          // the form always sends 3 inputs; keep only filled ones
          pastClients: dto.data.pastClients.filter(Boolean),
          avoid: dto.data.avoid,
        };
      case 3:
        return {
          areas: dto.data.areas,
          languages: dto.data.languages,
          languageOther: dto.data.languages.includes('Other')
            ? text(dto.data.languageOther)
            : null,
        };
      case 4:
        return { signals: dto.data.signals };
      case 5:
        return {
          popularity: dto.data.popularity,
          noChains: dto.data.noChains,
        };
      case 6:
        return { channels: dto.data.channels };
      case 7:
        return { skipListFile: text(dto.data.skipListFile) };
    }
  }
}
