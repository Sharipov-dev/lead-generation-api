import { z } from 'zod';
import { LeadStatus } from '../../../generated/prisma/enums.js';

export const listLeadsQuerySchema = z.object({
  status: z.enum(LeadStatus).optional(),
  search: z.string().trim().min(1).max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListLeadsQuery = z.infer<typeof listLeadsQuerySchema>;
