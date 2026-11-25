import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { Lead } from '../../../generated/prisma/client.js';
import { LeadsRepository } from '../repositories/leads.repository.js';

@Injectable()
export class GetLeadUseCase {
  constructor(private readonly leads: LeadsRepository) {}

  async execute(authUser: AuthUser, id: string): Promise<Lead> {
    const lead = await this.leads.findOwned(id, authUser.id);
    if (!lead) throw new NotFoundException('Lead not found');
    return lead;
  }
}
