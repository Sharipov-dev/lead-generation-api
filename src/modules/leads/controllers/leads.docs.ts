import { defineApiDocs } from '../../../common/swagger/api-docs.js';
import {
  leadListResponseSchema,
  leadResponseSchema,
  leadStatsResponseSchema,
} from '../dto/lead.response.js';
import { LeadsController } from './leads.controller.js';

export const leadsDocs = defineApiDocs(LeadsController, {
  create: {
    summary: 'Create a lead',
    created: leadResponseSchema,
    errors: { 409: 'A lead with this email already exists' },
  },
  list: {
    summary: 'List my leads (paginated, filterable)',
    ok: leadListResponseSchema,
  },
  stats: { summary: 'Lead counts by status', ok: leadStatsResponseSchema },
  get: {
    summary: 'Get a lead',
    ok: leadResponseSchema,
    errors: { 404: 'Lead not found' },
  },
  update: {
    summary: 'Update a lead',
    ok: leadResponseSchema,
    errors: {
      404: 'Lead not found',
      409: 'A lead with this email already exists',
    },
  },
  remove: {
    summary: 'Delete a lead',
    noContent: true,
    errors: { 404: 'Lead not found' },
  },
});
