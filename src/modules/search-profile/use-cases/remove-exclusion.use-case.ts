import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import { ExclusionsRepository } from '../repositories/exclusions.repository.js';

@Injectable()
export class RemoveExclusionUseCase {
  constructor(private readonly exclusions: ExclusionsRepository) {}

  async execute(authUser: AuthUser, id: string): Promise<void> {
    const deleted = await this.exclusions.deleteOwned(id, authUser.id);
    if (!deleted) throw new NotFoundException('Exclusion not found');
  }
}
