/**
 * POST /score contract between the main API and the scoring service.
 *
 * This file exists twice and the copies must stay byte-identical:
 *   - services/scoring/src/modules/scoring/dto/scoring.contract.ts (scoring service)
 *   - src/modules/scoring/dto/scoring.contract.ts                   (main API client)
 * The scoring service's tests fail when they differ. Change both together.
 * Only `zod` may be imported here.
 */
import { z } from 'zod';

export const SCORE_MAX_PLACES = 50;
/** Cleaned site text per place, in characters (≈ 1k tokens). Callers cut it. */
export const SITE_TEXT_MAX_CHARS = 4000;
export const REASONS_MAX = 3;
export const REASON_MAX_CHARS = 300;

export const SIGNAL_WEIGHTS = ['must', 'nice', 'ignore'] as const;
export const SIGNAL_ANSWERS = ['yes', 'no', 'unknown'] as const;
export const VERDICTS = ['fit', 'maybe', 'no_fit', 'unknown'] as const;
/** Same values as the SiteFetchStatus enum in the main API's schema. */
export const SITE_STATUSES = [
  'ok',
  'thin',
  'unreachable',
  'blocked',
  'disallowed',
] as const;

const shortText = (max: number) => z.string().trim().min(1).max(max);
/** signal ids are snake_case words, e.g. `projects`, `mentions` */
const signalId = z.string().regex(/^[a-z][a-z0-9_]{0,31}$/);

// ─── Request ────────────────────────────────────────────────────────────────

/** What the user sells and who they want (from search_profiles). */
export const scoreProfileSchema = z.object({
  services: z.array(shortText(100)).min(1).max(20),
  offer: z.string().trim().max(1000).nullish(),
  /** price range id, e.g. `500_2k` */
  price: z.string().trim().max(50).nullish(),
  industries: z.array(shortText(100)).max(50).default([]),
  signals: z.record(signalId, z.enum(SIGNAL_WEIGHTS)).default({}),
  languages: z.array(shortText(50)).max(10).default([]),
  /** free text from the user, e.g. "only owner-run shops" */
  notes: z.string().trim().max(1000).nullish(),
});

/** Facts found on the place's website (site_analyses). */
export const scoreSiteFactsSchema = z.object({
  status: z.enum(SITE_STATUSES),
  emailsCount: z.number().int().min(0).max(1000).default(0),
  /** e.g. `calendly`, `booksy` */
  bookingTools: z.array(shortText(50)).max(20).default([]),
  /** e.g. `google_ads`, `meta_pixel` */
  adPixels: z.array(shortText(50)).max(20).default([]),
  /** e.g. `facebook`, `instagram` */
  socials: z.array(shortText(30)).max(10).default([]),
  hasVideo: z.boolean().nullish(),
  mobileReady: z.boolean().nullish(),
  footerYear: z.number().int().min(1990).max(2100).nullish(),
  /** e.g. `wordpress`, `wix` */
  platform: z.string().trim().max(50).nullish(),
});

export const scorePlaceSchema = z.object({
  placeId: shortText(300),
  name: shortText(300),
  primaryType: z.string().trim().max(100).nullish(),
  types: z.array(shortText(100)).max(50).default([]),
  rating: z.number().min(0).max(5).nullish(),
  userRatingCount: z.number().int().min(0).nullish(),
  website: z.string().trim().max(2000).nullish(),
  domain: z.string().trim().max(253).nullish(),
  /** null when the place has no website or it wasn't analysed */
  site: scoreSiteFactsSchema.nullish(),
  siteText: z.string().max(SITE_TEXT_MAX_CHARS).nullish(),
});

export const scoreRequestSchema = z.object({
  profile: scoreProfileSchema,
  places: z
    .array(scorePlaceSchema)
    .min(1)
    .max(SCORE_MAX_PLACES)
    .refine(
      (places) => new Set(places.map((p) => p.placeId)).size === places.length,
      { message: 'placeId must be unique' },
    ),
});

// ─── Response ───────────────────────────────────────────────────────────────

export const placeScoreSchema = z.object({
  placeId: z.string(),
  /** 0–100; null exactly when verdict is `unknown` */
  score: z.number().int().min(0).max(100).nullable(),
  verdict: z.enum(VERDICTS),
  /** each reason cites a fact from the request; empty when `unknown` */
  reasons: z.array(z.string().max(REASON_MAX_CHARS)).max(REASONS_MAX),
  /** one answer per `must`/`nice` signal of the profile */
  signals: z.record(signalId, z.enum(SIGNAL_ANSWERS)),
});

export const scoreResponseSchema = z.object({
  /** model that produced the scores, e.g. `gemini-3.5-flash` or `fake` */
  model: z.string(),
  /** same order as the request's places, one entry per place */
  scores: z.array(placeScoreSchema),
  usage: z.object({
    inputTokens: z.number().int().min(0),
    outputTokens: z.number().int().min(0),
  }),
});

export type ScoreProfile = z.infer<typeof scoreProfileSchema>;
export type ScoreSiteFacts = z.infer<typeof scoreSiteFactsSchema>;
export type ScorePlace = z.infer<typeof scorePlaceSchema>;
/** What the caller builds (defaults not applied yet). */
export type ScoreRequestInput = z.input<typeof scoreRequestSchema>;
export type ScoreRequest = z.infer<typeof scoreRequestSchema>;
export type PlaceScore = z.infer<typeof placeScoreSchema>;
export type ScoreResponse = z.infer<typeof scoreResponseSchema>;
export type Verdict = (typeof VERDICTS)[number];
export type SignalAnswer = (typeof SIGNAL_ANSWERS)[number];
