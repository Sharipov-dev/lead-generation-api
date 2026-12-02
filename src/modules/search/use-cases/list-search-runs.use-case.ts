import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { SearchRun } from '../../../generated/prisma/client.js';
import { SearchRunsRepository } from '../repositories/search-runs.repository.js';

@Injectable()
export class ListSearchRunsUseCase {
  constructor(private readonly runs: SearchRunsRepository) {}

  execute(user: AuthUser): Promise<SearchRun[]> {
    return this.runs.listOwned(user.id);
  }
}
