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
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { uuidParamSchema } from '../../../common/schemas/id-param.schema.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  createLeadSchema,
  type CreateLeadDto,
} from '../dto/create-lead.dto.js';
import {
  leadListResponseSchema,
  leadResponseSchema,
  leadStatsResponseSchema,
} from '../dto/lead.response.js';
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

@ApiTags('leads')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Missing or invalid Firebase ID token',
})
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
  @ApiOperation({ summary: 'Create a lead' })
  @ApiCreatedResponse({ standardSchema: leadResponseSchema })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'A lead with this email already exists' })
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createLeadSchema }) dto: CreateLeadDto,
  ) {
    return this.createLead.execute(user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List my leads (paginated, filterable)' })
  @ApiOkResponse({ standardSchema: leadListResponseSchema })
  list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listLeadsQuerySchema }) query: ListLeadsQuery,
  ) {
    return this.listLeads.execute(user, query);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Lead counts by status' })
  @ApiOkResponse({ standardSchema: leadStatsResponseSchema })
  stats(@CurrentUser() user: AuthUser) {
    return this.getStats.execute(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a lead' })
  @ApiOkResponse({ standardSchema: leadResponseSchema })
  @ApiNotFoundResponse({ description: 'Lead not found' })
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ) {
    return this.getLead.execute(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a lead' })
  @ApiOkResponse({ standardSchema: leadResponseSchema })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiNotFoundResponse({ description: 'Lead not found' })
  @ApiConflictResponse({ description: 'A lead with this email already exists' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Body({ schema: updateLeadSchema }) dto: UpdateLeadDto,
  ) {
    return this.updateLead.execute(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a lead' })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiNotFoundResponse({ description: 'Lead not found' })
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ) {
    return this.deleteLead.execute(user, id);
  }
}
