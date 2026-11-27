import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { uuidParamSchema } from '../../../common/schemas/id-param.schema.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  createLeadSchema,
  type CreateLeadDto,
} from '../dto/create-lead.dto.js';
import {
  listLeadsQuerySchema,
  type ListLeadsQuery,
} from '../dto/list-leads.query.js';
import {
  updateLeadSchema,
  type UpdateLeadDto,
} from '../dto/update-lead.dto.js';
import { CreateLeadUseCase } from '../use-cases/create-lead.use-case.js';
import { DeleteLeadUseCase } from '../use-cases/delete-lead.use-case.js';
import { GetLeadStatsUseCase } from '../use-cases/get-lead-stats.use-case.js';
import { GetLeadUseCase } from '../use-cases/get-lead.use-case.js';
import { ListLeadsUseCase } from '../use-cases/list-leads.use-case.js';
import { UpdateLeadUseCase } from '../use-cases/update-lead.use-case.js';

@Controller('leads')
export class LeadsController {
  constructor(
    private readonly createLead: CreateLeadUseCase,
    private readonly getLead: GetLeadUseCase,
    private readonly listLeads: ListLeadsUseCase,
    private readonly updateLead: UpdateLeadUseCase,
    private readonly deleteLead: DeleteLeadUseCase,
    private readonly getStats: GetLeadStatsUseCase,
  ) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createLeadSchema }) dto: CreateLeadDto,
  ) {
    return this.createLead.execute(user, dto);
  }

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listLeadsQuerySchema }) query: ListLeadsQuery,
  ) {
    return this.listLeads.execute(user, query);
  }

  @Get('stats')
  stats(@CurrentUser() user: AuthUser) {
    return this.getStats.execute(user);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ) {
    return this.getLead.execute(user, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Body({ schema: updateLeadSchema }) dto: UpdateLeadDto,
  ) {
    return this.updateLead.execute(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ) {
    return this.deleteLead.execute(user, id);
  }
}
