import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { Lead } from '../../../generated/prisma/client.js';
import type { CreateLeadDto } from '../dto/create-lead.dto.js';
import { LeadsRepository } from '../repositories/leads.repository.js';
import { LeadNormalizerService } from '../services/lead-normalizer.service.js';

@Injectable()
export class CreateLeadUseCase {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly normalizer: LeadNormalizerService,
  ) {}

  execute(authUser: AuthUser, dto: CreateLeadDto): Promise<Lead> {
    // authUser.id is our users.id — the guard guarantees the profile exists
    return this.leads.create({
      ...dto,
      email: this.normalizer.email(dto.email),
      phone: this.normalizer.phone(dto.phone),
      ownerId: authUser.id,
    });
  }
}
