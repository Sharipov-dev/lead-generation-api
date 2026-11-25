import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import { LeadsRepository } from '../repositories/leads.repository.js';
import { GetLeadUseCase } from './get-lead.use-case.js';

@Injectable()
export class DeleteLeadUseCase {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly getLead: GetLeadUseCase,
  ) {}

  async execute(authUser: AuthUser, id: string): Promise<void> {
    await this.getLead.execute(authUser, id);
    await this.leads.delete(id);
  }
}
