import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { ImportSkipListDto } from '../dto/exclusions.dto.js';
import { parseSkipList } from '../services/skip-list-parser.js';
import { AddExclusionsUseCase } from './add-exclusions.use-case.js';

/** Adds businesses to skip from pasted text or CSV contents (one per line). */
@Injectable()
export class ImportSkipListUseCase {
  constructor(private readonly addExclusions: AddExclusionsUseCase) {}

  async execute(
    authUser: AuthUser,
    dto: ImportSkipListDto,
  ): Promise<{ added: number }> {
    const items = parseSkipList(dto.text);
    if (items.length === 0) return { added: 0 };
    return this.addExclusions.execute(authUser, { source: dto.source, items });
  }
}
