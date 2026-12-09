import { defineApiDocs } from '../../../common/swagger/api-docs.js';
import {
  foundPlacesResponseSchema,
  quotaResponseSchema,
  searchRunListResponseSchema,
  searchRunResponseSchema,
} from '../dto/search-run.response.js';
import { SearchRunsController } from './search-runs.controller.js';

export const searchRunsDocs = defineApiDocs(SearchRunsController, {
  start: {
    summary: 'Start a search for new leads',
    description:
      'Queues a run that finds businesses matching the search profile. Poll `GET /search-runs/{id}` for progress; ' +
      'the run stops at the monthly quota. Each business delivered uses one unit of the quota.',
    accepted: searchRunResponseSchema,
    errors: {
      400: 'Onboarding is not finished',
      402: 'The monthly quota is used up',
      409: 'A search is already running',
    },
  },
  list: { summary: 'My latest search runs', ok: searchRunListResponseSchema },
  quota: {
    summary: 'Monthly quota of shown businesses',
    ok: quotaResponseSchema,
  },
  get: {
    summary: 'Search run status and progress',
    ok: searchRunResponseSchema,
    errors: { 404: 'Search run not found' },
  },
  places: {
    summary: 'Businesses delivered by a run',
    ok: foundPlacesResponseSchema,
    errors: { 404: 'Search run not found' },
  },
});
