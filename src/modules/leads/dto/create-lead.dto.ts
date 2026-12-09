import { z } from 'zod';
import { normalizePhone } from '../../../common/utils/contacts.js';
import { LeadStatus } from '../../../generated/prisma/enums.js';

/** A phone `normalizePhone` can store (shared with the update DTO). */
export const leadPhoneSchema = z
  .string()
  .trim()
  .max(32)
  .refine((v) => normalizePhone(v) !== undefined, {
    message: 'Phone must have at least 7 digits',
  });

export const createLeadSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    email: z.email().max(320).optional(),
    phone: leadPhoneSchema.optional(),
    company: z.string().trim().max(200).optional(),
    source: z.string().trim().max(100).optional(),
    status: z.enum(LeadStatus).optional(),
    notes: z.string().max(5000).optional(),
  })
  .strict();

export type CreateLeadDto = z.infer<typeof createLeadSchema>;
