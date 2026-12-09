import { z } from 'zod';
import { SearchRunStatus } from '../../../generated/prisma/enums.js';
import { PAID_STOP_REASONS, RUN_STAGES } from '../pipeline/run-progress.js';

// Response shapes — used for OpenAPI docs only (responses are not re-validated).
export const searchRunResponseSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(SearchRunStatus),
    requested: z.number().int(),
    delivered: z.number().int(),
    progress: z.object({
      stage: z.enum(RUN_STAGES),
      radiusKm: z
        .number()
        .optional()
        .describe(
          'Radius the search has grown to; it goes from the centre out',
        ),
      cellsVisited: z.number().int().optional(),
      cellsSwept: z.number().int().optional(),
      freeRequests: z.number().int().optional(),
      placesFound: z.number().int().optional(),
      placesWithData: z.number().int().optional(),
      candidates: z.number().int().optional(),
      sitesAnalyzed: z.number().int().optional(),
      aiScored: z.number().int().optional(),
      paidStoppedBy: z.enum(PAID_STOP_REASONS).optional(),
      unsupportedNiches: z.array(z.string()).optional(),
      unknownAreas: z.array(z.string()).optional(),
    }),
    costUsd: z.string().describe('Estimated Google spend at list prices, USD'),
    aiModel: z
      .string()
      .nullable()
      .describe('Model that scored the run; null when AI scoring did not run'),
    aiInputTokens: z.number().int(),
    aiOutputTokens: z.number().int(),
    aiCostUsd: z
      .string()
      .describe('Estimated AI scoring spend at list prices, USD'),
    error: z.string().nullable(),
    createdAt: z.iso.datetime(),
    startedAt: z.iso.datetime().nullable(),
    finishedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'SearchRun' });

const siteSummarySchema = z
  .object({
    status: z.enum(['ok', 'thin', 'unreachable', 'blocked', 'disallowed']),
    platform: z.string().nullable(),
    emails: z.array(z.string()),
    socials: z.record(z.string(), z.string()),
    bookingTools: z.array(z.string()),
    adPixels: z.array(z.string()),
    hasVideo: z.boolean(),
    mobileReady: z.boolean().nullable(),
    footerYear: z.number().int().nullable(),
  })
  .meta({ id: 'SiteSummary' });

const foundPlaceResponseSchema = z
  .object({
    placeId: z.string(),
    name: z.string().nullable(),
    address: z.string().nullable(),
    lat: z.number().nullable(),
    lng: z.number().nullable(),
    primaryType: z.string().nullable(),
    phone: z.string().nullable(),
    website: z.string().nullable(),
    rating: z.number().nullable(),
    userRatingCount: z.number().int().nullable(),
    mapsUri: z.string().nullable(),
    site: siteSummarySchema.nullable(),
    /** other Google listings of the same business (e.g. its practitioners) */
    otherListings: z.array(
      z.object({ placeId: z.string(), name: z.string().nullable() }),
    ),
    /** AI scoring result; null when the AI did not rate this place */
    ai: z
      .object({
        score: z.number().int().min(0).max(100).nullable(),
        verdict: z.enum(['fit', 'maybe', 'no_fit', 'unknown']),
        reasons: z.array(z.string()),
      })
      .nullable(),
  })
  .meta({ id: 'FoundPlace' });

export const foundPlacesResponseSchema = z
  .array(foundPlaceResponseSchema)
  .meta({ id: 'FoundPlaces' });
export const searchRunListResponseSchema = z
  .array(searchRunResponseSchema)
  .meta({ id: 'SearchRunList' });

export const quotaResponseSchema = z
  .object({
    monthlyLimit: z.number().int(),
    used: z.number().int(),
    remaining: z.number().int(),
    periodStart: z.iso.datetime(),
  })
  .meta({ id: 'PlaceQuota' });
