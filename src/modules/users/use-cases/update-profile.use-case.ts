import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { User } from '../../../generated/prisma/client.js';
import type { UpdateProfileDto } from '../dto/update-profile.dto.js';
import { UsersRepository } from '../repositories/users.repository.js';

@Injectable()
export class UpdateProfileUseCase {
  constructor(private readonly users: UsersRepository) {}

  execute(authUser: AuthUser, dto: UpdateProfileDto): Promise<User> {
    return this.users.update(authUser.id, dto);
  }
}
