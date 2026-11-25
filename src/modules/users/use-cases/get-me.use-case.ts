import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { User } from '../../../generated/prisma/client.js';
import { UsersRepository } from '../repositories/users.repository.js';

@Injectable()
export class GetMeUseCase {
  constructor(private readonly users: UsersRepository) {}

  async execute(authUser: AuthUser): Promise<User> {
    const existing = await this.users.findById(authUser.id);
    if (existing) return existing;

    if (!authUser.email) {
      throw new UnauthorizedException('Token has no email claim');
    }
    return this.users.upsertFromAuth(authUser.id, authUser.email);
  }
}
