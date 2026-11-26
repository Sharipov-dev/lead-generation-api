import { z } from 'zod';
import {
  businessSizeSchema,
  exclusionSourceSchema,
  languageSchema,
  outreachChannelSchema,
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
    anywhere: z.boolean(),
    areas: z.array(searchAreaSchema),
    languages: z.array(languageSchema),
    languageOther: z.string().nullable(),
    signals: signalMapSchema,
    sizes: z.array(businessSizeSchema),
    noChains: z.boolean(),
    channels: z.array(outreachChannelSchema),
    skipListFile: z.string().nullable(),
    currentStep: z.number().int().min(1).max(7),
    completedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'SearchProfile' });

export const exclusionResponseSchema = z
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
