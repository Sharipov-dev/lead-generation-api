import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  updateProfileSchema,
  type UpdateProfileDto,
} from '../dto/update-profile.dto.js';
import { userResponseSchema } from '../dto/user.response.js';
import { GetMeUseCase } from '../use-cases/get-me.use-case.js';
import { UpdateProfileUseCase } from '../use-cases/update-profile.use-case.js';

@ApiTags('users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Missing or invalid Firebase ID token',
})
@Controller('users')
export class UsersController {
  constructor(
    private readonly getMe: GetMeUseCase,
    private readonly updateProfile: UpdateProfileUseCase,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Current user profile (created on first call)' })
  @ApiOkResponse({ standardSchema: userResponseSchema })
  me(@CurrentUser() user: AuthUser) {
    return this.getMe.execute(user);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiOkResponse({ standardSchema: userResponseSchema })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  update(
    @CurrentUser() user: AuthUser,
    @Body({ schema: updateProfileSchema }) dto: UpdateProfileDto,
  ) {
    return this.updateProfile.execute(user, dto);
  }
}
