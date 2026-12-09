import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  normalizeEmail,
  normalizePhone,
} from '../../../common/utils/contacts.js';
import type { Lead } from '../../../generated/prisma/client.js';
import type { CreateLeadDto } from '../dto/create-lead.dto.js';
import { LeadsRepository } from '../repositories/leads.repository.js';

@Injectable()
export class CreateLeadUseCase {
  constructor(private readonly leads: LeadsRepository) {}

  execute(authUser: AuthUser, dto: CreateLeadDto): Promise<Lead> {
    // authUser.id is our users.id — the guard guarantees the profile exists
    return this.leads.create({
      ...dto,
      email: dto.email && normalizeEmail(dto.email),
      phone: normalizePhone(dto.phone),
      ownerId: authUser.id,
    });
  }
}
