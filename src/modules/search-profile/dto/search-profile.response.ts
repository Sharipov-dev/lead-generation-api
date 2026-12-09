import { z } from 'zod';
import {
  exclusionSourceSchema,
  languageSchema,
  ONBOARDING_STEPS,
  outreachChannelSchema,
  popularityLevelSchema,
  priceRangeSchema,
  searchAreaSchema,
  serviceTypeSchema,
  signalMapSchema,
} from './search-profile.enums.js';

// Response shapes — used for OpenAPI docs only (responses are not re-validated).
export const searchProfileResponseSchema = z
  .object({
    id: z.uuid(),
    userId: z.uuid(),
    website: z.string().nullable(),
    filledFromSite: z.boolean(),
    services: z.array(serviceTypeSchema),
    otherService: z.string().nullable(),
    offer: z.string().nullable(),
    price: priceRangeSchema.nullable(),
    industries: z.array(z.string()),
    pastClients: z.array(z.string()),
    avoid: z.array(z.string()),
    areas: z.array(searchAreaSchema),
    languages: z.array(languageSchema),
    languageOther: z.string().nullable(),
    signals: signalMapSchema,
    popularity: z.array(popularityLevelSchema),
    noChains: z.boolean(),
    channels: z.array(outreachChannelSchema),
    skipListFile: z.string().nullable(),
    currentStep: z.number().int().min(1).max(ONBOARDING_STEPS),
    completedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'SearchProfile' });

const exclusionResponseSchema = z
  .object({
    id: z.uuid(),
    name: z.string().nullable(),
    domain: z.string().nullable(),
    mapsUrl: z.string().nullable(),
    source: exclusionSourceSchema,
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Exclusion' });

export const exclusionListResponseSchema = z.array(exclusionResponseSchema);

export const addedCountResponseSchema = z
  .object({ added: z.number().int() })
  .meta({ id: 'AddedCount' });
