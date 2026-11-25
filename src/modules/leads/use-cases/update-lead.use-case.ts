import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { Lead } from '../../../generated/prisma/client.js';
import type { UpdateLeadDto } from '../dto/update-lead.dto.js';
import { LeadsRepository } from '../repositories/leads.repository.js';
import { LeadNormalizerService } from '../services/lead-normalizer.service.js';
import { GetLeadUseCase } from './get-lead.use-case.js';

@Injectable()
export class UpdateLeadUseCase {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly normalizer: LeadNormalizerService,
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
      email: this.normalizer.email(dto.email),
      phone: this.normalizer.phone(dto.phone),
    });
  }
}
