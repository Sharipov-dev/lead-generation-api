import { defineApiDocs } from '../../../common/swagger/api-docs.js';
import { searchProfileResponseSchema } from '../dto/search-profile.response.js';
import { SearchProfileController } from './search-profile.controller.js';

export const searchProfileDocs = defineApiDocs(SearchProfileController, {
  get: {
    summary: 'My search profile (onboarding answers)',
    ok: searchProfileResponseSchema,
    errors: { 404: 'Onboarding not started yet' },
  },
  save: {
    summary: 'Save one onboarding step',
    description:
      'Body is `{ step, data }`; `data` holds the fields of that step. Creates the profile on the first call and advances `currentStep`.',
    ok: searchProfileResponseSchema,
  },
  finish: {
    summary: 'Finish onboarding (sets completedAt)',
    ok: searchProfileResponseSchema,
    errors: {
      400: 'Steps 1–6 are not saved yet, or no area is picked',
      404: 'Onboarding not started yet',
    },
  },
  remove: {
    summary: 'Reset onboarding (deletes profile and skip list)',
    noContent: true,
    errors: { 404: 'Onboarding not started yet' },
  },
});
