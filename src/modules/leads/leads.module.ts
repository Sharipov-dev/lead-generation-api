import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { LeadsController } from './controllers/leads.controller.js';
import { LeadsQueries } from './repositories/leads.queries.js';
import { LeadsRepository } from './repositories/leads.repository.js';
import { LeadNormalizerService } from './services/lead-normalizer.service.js';
import { CreateLeadUseCase } from './use-cases/create-lead.use-case.js';
import { DeleteLeadUseCase } from './use-cases/delete-lead.use-case.js';
import { GetLeadStatsUseCase } from './use-cases/get-lead-stats.use-case.js';
import { GetLeadUseCase } from './use-cases/get-lead.use-case.js';
import { ListLeadsUseCase } from './use-cases/list-leads.use-case.js';
import { UpdateLeadUseCase } from './use-cases/update-lead.use-case.js';

@Module({
  imports: [UsersModule],
  controllers: [LeadsController],
  providers: [
    LeadsRepository,
    LeadsQueries,
    LeadNormalizerService,
    CreateLeadUseCase,
    GetLeadUseCase,
    ListLeadsUseCase,
    UpdateLeadUseCase,
    DeleteLeadUseCase,
    GetLeadStatsUseCase,
  ],
})
export class LeadsModule {}
