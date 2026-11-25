import { z } from 'zod';
import { LeadStatus } from '../../../generated/prisma/enums.js';

export const createLeadSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    email: z.email().max(320).optional(),
    phone: z.string().trim().min(3).max(32).optional(),
    company: z.string().trim().max(200).optional(),
    source: z.string().trim().max(100).optional(),
    status: z.enum(LeadStatus).optional(),
    notes: z.string().max(5000).optional(),
  })
  .strict();

export type CreateLeadDto = z.infer<typeof createLeadSchema>;
