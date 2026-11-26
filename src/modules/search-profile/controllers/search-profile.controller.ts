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
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import { saveStepSchema, type SaveStepDto } from '../dto/save-step.dto.js';
import { searchProfileResponseSchema } from '../dto/search-profile.response.js';
import { CompleteSearchProfileUseCase } from '../use-cases/complete-search-profile.use-case.js';
import { DeleteSearchProfileUseCase } from '../use-cases/delete-search-profile.use-case.js';
import { GetSearchProfileUseCase } from '../use-cases/get-search-profile.use-case.js';
import { SaveSearchProfileStepUseCase } from '../use-cases/save-search-profile-step.use-case.js';

@ApiTags('search-profile')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Missing or invalid Firebase ID token',
})
@Controller('search-profile')
export class SearchProfileController {
  constructor(
    private readonly getProfile: GetSearchProfileUseCase,
    private readonly saveStep: SaveSearchProfileStepUseCase,
    private readonly complete: CompleteSearchProfileUseCase,
    private readonly deleteProfile: DeleteSearchProfileUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'My search profile (onboarding answers)' })
  @ApiOkResponse({ standardSchema: searchProfileResponseSchema })
  @ApiNotFoundResponse({ description: 'Onboarding not started yet' })
  get(@CurrentUser() user: AuthUser) {
    return this.getProfile.execute(user);
  }

  @Patch()
  @ApiOperation({
    summary: 'Save one onboarding step',
    description:
      'Body is `{ step, data }`; `data` holds the fields of that step. Creates the profile on the first call and advances `currentStep`.',
  })
  @ApiOkResponse({ standardSchema: searchProfileResponseSchema })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  save(
    @CurrentUser() user: AuthUser,
    @Body({ schema: saveStepSchema }) dto: SaveStepDto,
  ) {
    return this.saveStep.execute(user, dto);
  }

  @Post('complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finish onboarding (sets completedAt)' })
  @ApiOkResponse({ standardSchema: searchProfileResponseSchema })
  @ApiBadRequestResponse({ description: 'Steps 1–6 are not saved yet' })
  @ApiNotFoundResponse({ description: 'Onboarding not started yet' })
  finish(@CurrentUser() user: AuthUser) {
    return this.complete.execute(user);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Reset onboarding (deletes profile and skip list)' })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiNotFoundResponse({ description: 'Onboarding not started yet' })
  remove(@CurrentUser() user: AuthUser) {
    return this.deleteProfile.execute(user);
  }
}
