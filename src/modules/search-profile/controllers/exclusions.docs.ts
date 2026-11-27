import { defineApiDocs } from '../../../common/swagger/api-docs.js';
import {
  addedCountResponseSchema,
  exclusionListResponseSchema,
} from '../dto/search-profile.response.js';
import { ExclusionsController } from './exclusions.controller.js';

export const exclusionsDocs = defineApiDocs(ExclusionsController, {
  list: { summary: 'My skip list', ok: exclusionListResponseSchema },
  add: {
    summary: 'Add businesses to the skip list',
    created: addedCountResponseSchema,
  },
  import: {
    summary: 'Import a pasted list or CSV contents',
    description:
      'One business per line: a name, a website or a Google Maps link (CSV: first column). Invalid lines are skipped.',
    created: addedCountResponseSchema,
  },
  remove: {
    summary: 'Remove a business from the skip list',
    noContent: true,
    errors: { 404: 'Exclusion not found' },
  },
});
