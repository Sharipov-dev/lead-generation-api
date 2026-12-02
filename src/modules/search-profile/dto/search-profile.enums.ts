import { z } from 'zod';
import {
  ExclusionSource,
  Language,
  OutreachChannel,
  PopularityLevel,
  ServiceType,
} from '../../../generated/prisma/enums.js';

/** Closed lists from the onboarding (same ids as the frontend). */
export const serviceTypeSchema = z.enum(ServiceType);
export const languageSchema = z.enum(Language);
export const popularityLevelSchema = z.enum(PopularityLevel);
export const outreachChannelSchema = z.enum(OutreachChannel);
export const exclusionSourceSchema = z.enum(ExclusionSource);

export const PRICE_RANGES = [
  'under_500',
  '500_2k',
  '2k_5k',
  '5k_plus',
  'retainer',
] as const;
export const priceRangeSchema = z.enum(PRICE_RANGES);

export const SIGNAL_IDS = [
  'projects',
  'mentions',
  'multisite',
  'growing',
  'site',
  'reviews',
  'rating',
  'claimed',
  // legacy: no longer offered in onboarding (we have no data source, see TASK-10); kept so saved profiles still parse
  'replies',
  'booking',
  'ads',
  'new',
] as const;
export const SIGNAL_WEIGHTS = ['must', 'nice', 'ignore'] as const;

/** Partial<Record<SignalId, SignalWeight>> */
export const signalMapSchema = z.partialRecord(
  z.enum(SIGNAL_IDS),
  z.enum(SIGNAL_WEIGHTS),
);

export const searchAreaSchema = z.strictObject({
  city: z.string().trim().min(1).max(100),
  region: z.string().trim().min(1).max(100),
  radiusKm: z.number().int().min(1).max(200),
});

export const ONBOARDING_STEPS = 7;
