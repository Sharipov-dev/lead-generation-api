import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  normalizeEmail,
  normalizePhone,
} from '../../../common/utils/contacts.js';
import type { Lead } from '../../../generated/prisma/client.js';
import type { UpdateLeadDto } from '../dto/update-lead.dto.js';
import { LeadsRepository } from '../repositories/leads.repository.js';
import { GetLeadUseCase } from './get-lead.use-case.js';

@Injectable()
export class UpdateLeadUseCase {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly getLead: GetLeadUseCase,
  ) {}

  async execute(
    authUser: AuthUser,
    id: string,
    dto: UpdateLeadDto,
  ): Promise<Lead> {
    await this.getLead.execute(authUser, id); // 404 if the lead belongs to someone else or doesn't exist

    return this.leads.update(id, {
      ...dto,
      // null clears the field, undefined leaves it unchanged
      email: dto.email && normalizeEmail(dto.email),
      phone: dto.phone && normalizePhone(dto.phone),
    });
  }
}
