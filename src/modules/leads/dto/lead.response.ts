import { z } from 'zod';
import { LeadStatus } from '../../../generated/prisma/enums.js';

// Response shapes — used for OpenAPI docs only (responses are not re-validated).
export const leadResponseSchema = z
  .object({
    id: z.uuid(),
    ownerId: z.string(),
    name: z.string(),
    email: z.email().nullable(),
    phone: z.string().nullable(),
    company: z.string().nullable(),
    source: z.string().nullable(),
    status: z.enum(LeadStatus),
    notes: z.string().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Lead' });

export const leadListResponseSchema = z
  .object({
    items: z.array(leadResponseSchema),
    total: z.number().int(),
    page: z.number().int(),
    limit: z.number().int(),
  })
  .meta({ id: 'LeadList' });

export const leadStatsResponseSchema = z
  .object({
    total: z.number().int(),
    byStatus: z.array(
      z.object({ status: z.enum(LeadStatus), count: z.number().int() }),
    ),
  })
  .meta({ id: 'LeadStats' });
