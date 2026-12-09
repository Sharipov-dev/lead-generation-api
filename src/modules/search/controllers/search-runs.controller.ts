import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { uuidParamSchema } from '../../../common/dto/uuid-param.dto.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  startSearchRunSchema,
  type StartSearchRunDto,
} from '../dto/start-search-run.dto.js';
import { GetQuotaUseCase } from '../use-cases/get-quota.use-case.js';
import { GetSearchRunUseCase } from '../use-cases/get-search-run.use-case.js';
import { ListRunPlacesUseCase } from '../use-cases/list-run-places.use-case.js';
import { ListSearchRunsUseCase } from '../use-cases/list-search-runs.use-case.js';
import { StartSearchRunUseCase } from '../use-cases/start-search-run.use-case.js';

@Controller('search-runs')
export class SearchRunsController {
  constructor(
    private readonly startRun: StartSearchRunUseCase,
    private readonly getRun: GetSearchRunUseCase,
    private readonly listRuns: ListSearchRunsUseCase,
    private readonly listPlaces: ListRunPlacesUseCase,
    private readonly getQuota: GetQuotaUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  start(
    @CurrentUser() user: AuthUser,
    @Body({ schema: startSearchRunSchema }) dto: StartSearchRunDto,
  ) {
    return this.startRun.execute(user, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.listRuns.execute(user);
  }

  @Get('quota')
  quota(@CurrentUser() user: AuthUser) {
    return this.getQuota.execute(user);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ) {
    return this.getRun.execute(user, id);
  }

  @Get(':id/places')
  places(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ) {
    return this.listPlaces.execute(user, id);
  }
}
