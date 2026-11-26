import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { Exclusion } from '../../../generated/prisma/client.js';
import { ExclusionsRepository } from '../repositories/exclusions.repository.js';

@Injectable()
export class ListExclusionsUseCase {
  constructor(private readonly exclusions: ExclusionsRepository) {}

  execute(authUser: AuthUser): Promise<Exclusion[]> {
    return this.exclusions.listByUserId(authUser.id);
  }
}
