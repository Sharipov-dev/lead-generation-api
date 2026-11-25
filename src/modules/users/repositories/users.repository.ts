import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { Prisma, User } from '../../../generated/prisma/client.js';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Создаёт профиль при первом обращении пользователя из Firebase Auth. */
  upsertFromAuth(id: string, email: string | null): Promise<User> {
    return this.prisma.user.upsert({
      where: { id },
      create: { id, email },
      update: email ? { email } : {},
    });
  }

  update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return this.prisma.user.update({ where: { id }, data });
  }
}
