import type {
  Exclusion,
  Place,
  SiteAnalysis,
} from '../../../generated/prisma/client.js';
import type {
  OutreachChannel,
  PopularityLevel,
} from '../../../generated/prisma/enums.js';
import { normalizeDomain } from '../../places/services/business-grouping.js';
import { storedSocials } from '../../site-analysis/services/socials.js';
import {
  popularityCutoffs,
  popularityLevel,
  type PopularityCutoffs,
} from './popularity-level.js';
import { inCircle, type Circle } from '../geo/tiles.js';

export type SignalWeight = 'must' | 'nice' | 'ignore';
export type SignalMap = Partial<Record<string, SignalWeight>>;
/** true / false, or null when we can't tell from the data we have */
export type SignalValue = boolean | null;

/** Why a candidate was dropped; stored in run_candidates.reject_reason. */
export type RejectReason =
  | 'no_data'
  | 'outside_area'
  | 'closed'
  | 'already_seen'
  | 'already_seen_business'
  | 'skip_list'
  | 'avoided_industry'
  | 'chain'
  | 'no_channel'
  | 'popularity'
  | `signal_${string}`
  | 'ai_no_fit';

/** Franchise brands that are chains even when we see only one location. */
const CHAIN_BRANDS: readonly string[] = [
  'tim hortons',
  'starbucks',
  "mcdonald's",
  'subway',
  'shoppers drug mart',
  'rexall',
  'dollarama',
  'canadian tire',
  'home depot',
  'walmart',
  'costco',
  'loblaws',
  'no frills',
  'metro',
  'sobeys',
  'goodlife fitness',
  'planet fitness',
  'anytime fitness',
  'f45',
  'orangetheory',
  'first choice haircutters',
  'great clips',
  'supercuts',
  'jiffy lube',
  'mr. lube',
  'midas',
  'speedy auto',
  'kal tire',
  'pet valu',
  'petsmart',
  'banfield',
  'vca',
  'lifelabs',
  'dynacare',
  'jack astor',
  'boston pizza',
  'pizza pizza',
  "domino's",
  'a&w',
  'harvey',
  "wendy's",
  'burger king',
  'kfc',
  'popeyes',
  'second cup',
  'remax',
  're/max',
  'royal lepage',
  'century 21',
  'coldwell banker',
  'h&r block',
  'servicemaster',
  'molly maid',
  'merry maids',
  'first service residential',
  'dentalcorp',
];

export interface SkipList {
  domains: Set<string>;
  names: Set<string>;
  /** place ids and `cid=` values from pasted Google Maps links */
  mapsRefs: Set<string>;
}

const normName = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The `cid` of a Google Maps link, the listing's numeric id. */
const mapsCid = (url: string) => /[?&]cid=(\d+)/.exec(url)?.[1];

export function buildSkipList(
  exclusions: readonly Pick<Exclusion, 'name' | 'domain' | 'mapsUrl'>[],
): SkipList {
  const list: SkipList = {
    domains: new Set(),
    names: new Set(),
    mapsRefs: new Set(),
  };
  for (const e of exclusions) {
    const domain = normalizeDomain(e.domain ?? undefined);
    if (domain) list.domains.add(domain);
    if (e.name?.trim()) list.names.add(normName(e.name));
    if (e.mapsUrl) {
      const cid = mapsCid(e.mapsUrl);
      if (cid) list.mapsRefs.add(`cid:${cid}`);
      const placeId = /place_id[:=]([\w-]+)/.exec(e.mapsUrl)?.[1];
      if (placeId) list.mapsRefs.add(placeId);
    }
  }
  return list;
}

function onSkipList(place: Place, skip: SkipList): boolean {
  if (place.domain && skip.domains.has(place.domain)) return true;
  if (place.name && skip.names.has(normName(place.name))) return true;
  if (skip.mapsRefs.has(place.id)) return true;
  const cid = place.mapsUri && mapsCid(place.mapsUri);
  return !!cid && skip.mapsRefs.has(`cid:${cid}`);
}

const CHAIN_BRAND_NAMES = CHAIN_BRANDS.map(normName);

export function isChainBrand(name: string | null): boolean {
  if (!name) return false;
  const n = normName(name);
  return CHAIN_BRAND_NAMES.some((b) => n === b || n.startsWith(`${b} `));
}

export interface SelectionContext {
  areas: readonly Circle[];
  /** places this user has already been shown (any status) */
  seenPlaceIds: ReadonlySet<string>;
  skip: SkipList;
  avoidTypes: ReadonlySet<string>;
  channels: readonly OutreachChannel[];
  noChains: boolean;
  /** domains seen at 3+ addresses */
  chainDomains: ReadonlySet<string>;
  popularity: readonly PopularityLevel[];
  popularityCutoffs: PopularityCutoffs | null;
  signals: SignalMap;
  /** site analyses by place id; absent before stage 3 ran for the place */
  sites?: ReadonlyMap<string, SiteAnalysis>;
  now?: Date;
}

const OUTDATED_SITE_YEARS = 3;

/** Signals we can tell from Places data and the site analysis. Others need AI (null). */
export function evaluateSignals(
  place: Place,
  ctx: SelectionContext,
): Record<string, SignalValue> {
  const site = ctx.sites?.get(place.id);
  const siteOk = site?.status === 'ok';
  const year = (ctx.now ?? new Date()).getFullYear();
  return {
    rating: place.rating == null ? null : place.rating < 4.0,
    reviews:
      place.userRatingCount == null || !ctx.popularityCutoffs
        ? null
        : place.userRatingCount <= ctx.popularityCutoffs.lowMax,
    site: !place.website
      ? true
      : !site
        ? null
        : site.status === 'unreachable' ||
          site.status === 'thin' ||
          site.mobileReady === false ||
          (site.footerYear != null &&
            site.footerYear < year - OUTDATED_SITE_YEARS),
    booking: siteOk ? site.bookingTools.length === 0 : null,
    ads: siteOk
      ? !site.adPixels.some(
          (p) => p === 'google_ads' || p === 'meta' || p === 'tiktok',
        )
      : null,
  };
}

function hasChannel(
  place: Place,
  channel: OutreachChannel,
  site: SiteAnalysis | undefined,
): boolean | null {
  switch (channel) {
    case 'phone':
      return !!place.phone;
    case 'email':
      if (!place.website) return false;
      return site ? site.emails.length > 0 : null;
    case 'dm':
      if (!place.website) return false;
      return site ? Object.keys(storedSocials(site)).length > 0 : null;
  }
}

/**
 * First rule a candidate breaks, or null if it passes. Unknown values never
 * reject: a must-have signal we can't check yet is checked again after the
 * site analysis.
 */
export function rejectReason(
  place: Place,
  ctx: SelectionContext,
): RejectReason | null {
  if (place.dataTier !== 'enterprise') return 'no_data';
  if (place.lat == null || place.lng == null) return 'no_data';
  if (!ctx.areas.some((a) => inCircle({ lat: place.lat!, lng: place.lng! }, a)))
    return 'outside_area';
  if (place.businessStatus && place.businessStatus !== 'OPERATIONAL')
    return 'closed';
  if (ctx.seenPlaceIds.has(place.id)) return 'already_seen';
  if (onSkipList(place, ctx.skip)) return 'skip_list';
  if (place.types.some((t) => ctx.avoidTypes.has(t))) return 'avoided_industry';
  if (
    ctx.noChains &&
    ((place.domain && ctx.chainDomains.has(place.domain)) ||
      isChainBrand(place.name))
  )
    return 'chain';

  if (ctx.channels.length > 0) {
    const site = ctx.sites?.get(place.id);
    const results = ctx.channels.map((c) => hasChannel(place, c, site));
    if (results.every((r) => r === false)) return 'no_channel';
  }

  if (
    ctx.popularityCutoffs &&
    ctx.popularity.length > 0 &&
    ctx.popularity.length < 3
  ) {
    const level = popularityLevel(
      place.userRatingCount ?? 0,
      ctx.popularityCutoffs,
    );
    if (!ctx.popularity.includes(level)) return 'popularity';
  }

  const values = evaluateSignals(place, ctx);
  for (const [signal, weight] of Object.entries(ctx.signals)) {
    if (weight === 'must' && values[signal] === false)
      return `signal_${signal}`;
  }
  return null;
}

/** Review-count cut-offs from the places found (the niche + area pool). */
export function poolCutoffs(
  places: readonly Place[],
): PopularityCutoffs | null {
  const counts = places
    .filter((p) => p.dataTier === 'enterprise')
    .map((p) => p.userRatingCount ?? 0);
  return counts.length >= 5 ? popularityCutoffs(counts) : null;
}

const RANKING = {
  /** rank drops by this much for every user the place was already shown to */
  timesShownPenalty: 0.05,
  /** bonus per "nice to have" signal the place shows */
  niceSignalBonus: 0.1,
} as const;

/**
 * Score without AI, 0..~1.3: a reachable, established business that shows the
 * nice-to-have signals ranks first. Replaced by the AI score when scoring runs.
 */
export function codeScore(place: Place, ctx: SelectionContext): number {
  const rating = place.rating == null ? 0.5 : place.rating / 5;
  const reviews = Math.min(1, Math.log10((place.userRatingCount ?? 0) + 1) / 3);
  const contact = (place.phone ? 0.5 : 0) + (place.website ? 0.5 : 0);
  let score = 0.3 * rating + 0.3 * reviews + 0.4 * contact;
  const values = evaluateSignals(place, ctx);
  for (const [signal, weight] of Object.entries(ctx.signals)) {
    if (weight === 'nice' && values[signal] === true)
      score += RANKING.niceSignalBonus;
  }
  return score;
}

/** Spreads places between users: the more often a place was shown, the lower it ranks. */
export function rankOf(score: number, timesShown: number): number {
  return score - RANKING.timesShownPenalty * timesShown;
}
