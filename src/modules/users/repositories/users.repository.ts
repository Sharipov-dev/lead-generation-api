import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { Prisma, User } from '../../../generated/prisma/client.js';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByFirebaseUid(firebaseUid: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { firebaseUid } });
  }

  /**
   * Creates the profile on the Firebase user's first request.
   * INSERT ... ON CONFLICT (firebase_uid) DO NOTHING, then read: concurrent
   * first requests all get the same row instead of a unique violation.
   */
  async createFromFirebase(
    firebaseUid: string,
    email: string | null,
  ): Promise<User> {
    await this.prisma.user.createMany({
      data: { firebaseUid, email },
      skipDuplicates: true,
    });
    return this.prisma.user.findUniqueOrThrow({ where: { firebaseUid } });
  }

  update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return this.prisma.user.update({ where: { id }, data });
  }
}
