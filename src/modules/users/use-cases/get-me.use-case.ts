import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { User } from '../../../generated/prisma/client.js';
import { UsersRepository } from '../repositories/users.repository.js';

@Injectable()
export class GetMeUseCase {
  constructor(private readonly users: UsersRepository) {}

  async execute(authUser: AuthUser): Promise<User> {
    // the guard has already resolved/created the profile; this only re-reads it
    const user = await this.users.findById(authUser.id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
