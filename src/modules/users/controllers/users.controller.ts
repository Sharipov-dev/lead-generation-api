import { Body, Controller, Get, Patch } from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  updateProfileSchema,
  type UpdateProfileDto,
} from '../dto/update-profile.dto.js';
import { GetMeUseCase } from '../use-cases/get-me.use-case.js';
import { UpdateProfileUseCase } from '../use-cases/update-profile.use-case.js';

@Controller('users')
export class UsersController {
  constructor(
    private readonly getMe: GetMeUseCase,
    private readonly updateProfile: UpdateProfileUseCase,
  ) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.getMe.execute(user);
  }

  @Patch('me')
  update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) dto: UpdateProfileDto,
  ) {
    return this.updateProfile.execute(user, dto);
  }
}
