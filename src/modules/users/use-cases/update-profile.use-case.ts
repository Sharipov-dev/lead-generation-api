import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { User } from '../../../generated/prisma/client.js';
import type { UpdateProfileDto } from '../dto/update-profile.dto.js';
import { UsersRepository } from '../repositories/users.repository.js';
import { GetMeUseCase } from './get-me.use-case.js';

@Injectable()
export class UpdateProfileUseCase {
  constructor(
    private readonly users: UsersRepository,
    private readonly getMe: GetMeUseCase,
  ) {}

  async execute(authUser: AuthUser, dto: UpdateProfileDto): Promise<User> {
    // гарантируем, что профиль существует
    await this.getMe.execute(authUser);
    return this.users.update(authUser.id, dto);
  }
}
