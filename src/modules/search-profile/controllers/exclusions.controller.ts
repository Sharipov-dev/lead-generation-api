import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { uuidParamSchema } from '../../../common/schemas/id-param.schema.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  addExclusionsSchema,
  importSkipListSchema,
  type AddExclusionsDto,
  type ImportSkipListDto,
} from '../dto/exclusions.dto.js';
import { AddExclusionsUseCase } from '../use-cases/add-exclusions.use-case.js';
import { ImportSkipListUseCase } from '../use-cases/import-skip-list.use-case.js';
import { ListExclusionsUseCase } from '../use-cases/list-exclusions.use-case.js';
import { RemoveExclusionUseCase } from '../use-cases/remove-exclusion.use-case.js';

/** Skip list: businesses that must never be shown as leads (onboarding step 7). */
@Controller('search-profile/exclusions')
export class ExclusionsController {
  constructor(
    private readonly listExclusions: ListExclusionsUseCase,
    private readonly addExclusions: AddExclusionsUseCase,
    private readonly importSkipList: ImportSkipListUseCase,
    private readonly removeExclusion: RemoveExclusionUseCase,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.listExclusions.execute(user);
  }

  @Post()
  add(
    @CurrentUser() user: AuthUser,
    @Body({ schema: addExclusionsSchema }) dto: AddExclusionsDto,
  ) {
    return this.addExclusions.execute(user, dto);
  }

  @Post('import')
  import(
    @CurrentUser() user: AuthUser,
    @Body({ schema: importSkipListSchema }) dto: ImportSkipListDto,
  ) {
    return this.importSkipList.execute(user, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ) {
    return this.removeExclusion.execute(user, id);
  }
}
