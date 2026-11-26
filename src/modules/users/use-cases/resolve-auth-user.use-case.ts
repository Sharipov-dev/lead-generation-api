import { Injectable } from '@nestjs/common';
import type { User } from '../../../generated/prisma/client.js';
import { UsersRepository } from '../repositories/users.repository.js';

export interface FirebaseIdentity {
  firebaseUid: string;
  email: string | null;
}

/**
 * Maps a verified Firebase identity to our user: finds it by firebase_uid,
 * creates it on first sign-in, and keeps the email copy in sync.
 */
@Injectable()
export class ResolveAuthUserUseCase {
  constructor(private readonly users: UsersRepository) {}

  async execute({ firebaseUid, email }: FirebaseIdentity): Promise<User> {
    const existing = await this.users.findByFirebaseUid(firebaseUid);
    if (!existing) return this.users.createFromFirebase(firebaseUid, email);

    if (email && existing.email !== email) {
      return this.users.update(existing.id, { email });
    }
    return existing;
  }
}
