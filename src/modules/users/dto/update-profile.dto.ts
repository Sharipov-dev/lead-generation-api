import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1).max(200).nullable(),
    phone: z.string().trim().min(3).max(32).nullable(),
    company: z.string().trim().min(1).max(200).nullable(),
    avatarUrl: z.url().nullable(),
  })
  .partial()
  .strict();

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
