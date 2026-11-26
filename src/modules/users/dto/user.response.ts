import { z } from 'zod';

// Response shape — used for OpenAPI docs only (responses are not re-validated).
export const userResponseSchema = z
  .object({
    id: z.uuid(),
    firebaseUid: z.string().describe('Firebase UID'),
    email: z.email().nullable(),
    fullName: z.string().nullable(),
    phone: z.string().nullable(),
    company: z.string().nullable(),
    avatarUrl: z.url().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'User' });
