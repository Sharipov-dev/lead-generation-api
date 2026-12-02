import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { SearchRun } from '../../../generated/prisma/client.js';
import { SearchRunsRepository } from '../repositories/search-runs.repository.js';

@Injectable()
export class GetSearchRunUseCase {
  constructor(private readonly runs: SearchRunsRepository) {}

  async execute(user: AuthUser, id: string): Promise<SearchRun> {
    const run = await this.runs.findOwned(id, user.id);
    if (!run) throw new NotFoundException('Search run not found');
    return run;
  }
}
