import { z } from 'zod';
import { LeadStatus } from '../../../generated/prisma/enums.js';
import { leadPhoneSchema } from './create-lead.dto.js';

export const updateLeadSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    email: z.email().max(320).nullable(),
    phone: leadPhoneSchema.nullable(),
    company: z.string().trim().max(200).nullable(),
    source: z.string().trim().max(100).nullable(),
    status: z.enum(LeadStatus),
    notes: z.string().max(5000).nullable(),
  })
  .partial()
  .strict();

export type UpdateLeadDto = z.infer<typeof updateLeadSchema>;
