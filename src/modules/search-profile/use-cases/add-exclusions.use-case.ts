import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { AddExclusionsDto } from '../dto/exclusions.dto.js';
import { ExclusionsRepository } from '../repositories/exclusions.repository.js';
import { SearchProfilesRepository } from '../repositories/search-profiles.repository.js';

@Injectable()
export class AddExclusionsUseCase {
  constructor(
    private readonly profiles: SearchProfilesRepository,
    private readonly exclusions: ExclusionsRepository,
  ) {}

  async execute(
    authUser: AuthUser,
    dto: AddExclusionsDto,
  ): Promise<{ added: number }> {
    // the skip list can be filled before the other steps are saved
    const profile = await this.profiles.ensure(authUser.id);
    const added = await this.exclusions.addMany(
      profile.id,
      dto.source,
      dto.items,
    );
    return { added };
  }
}
