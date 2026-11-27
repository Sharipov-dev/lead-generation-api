import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import { saveStepSchema, type SaveStepDto } from '../dto/save-step.dto.js';
import { CompleteSearchProfileUseCase } from '../use-cases/complete-search-profile.use-case.js';
import { DeleteSearchProfileUseCase } from '../use-cases/delete-search-profile.use-case.js';
import { GetSearchProfileUseCase } from '../use-cases/get-search-profile.use-case.js';
import { SaveSearchProfileStepUseCase } from '../use-cases/save-search-profile-step.use-case.js';

@Controller('search-profile')
export class SearchProfileController {
  constructor(
    private readonly getProfile: GetSearchProfileUseCase,
    private readonly saveStep: SaveSearchProfileStepUseCase,
    private readonly complete: CompleteSearchProfileUseCase,
    private readonly deleteProfile: DeleteSearchProfileUseCase,
  ) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.getProfile.execute(user);
  }

  @Patch()
  save(
    @CurrentUser() user: AuthUser,
    @Body({ schema: saveStepSchema }) dto: SaveStepDto,
  ) {
    return this.saveStep.execute(user, dto);
  }

  @Post('complete')
  @HttpCode(HttpStatus.OK)
  finish(@CurrentUser() user: AuthUser) {
    return this.complete.execute(user);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser) {
    return this.deleteProfile.execute(user);
  }
}
