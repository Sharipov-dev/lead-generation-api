import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { Lead } from '../../../generated/prisma/client.js';
import { GetMeUseCase } from '../../users/use-cases/get-me.use-case.js';
import type { CreateLeadDto } from '../dto/create-lead.dto.js';
import { LeadsRepository } from '../repositories/leads.repository.js';
import { LeadNormalizerService } from '../services/lead-normalizer.service.js';

@Injectable()
export class CreateLeadUseCase {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly normalizer: LeadNormalizerService,
    private readonly getMe: GetMeUseCase,
  ) {}

  async execute(authUser: AuthUser, dto: CreateLeadDto): Promise<Lead> {
    // профиль владельца должен существовать (FK leads.owner_id → users.id)
    await this.getMe.execute(authUser);

    return this.leads.create({
      ...dto,
      email: this.normalizer.email(dto.email),
      phone: this.normalizer.phone(dto.phone),
      ownerId: authUser.id,
    });
  }
}
