import type { ScorePlace, ScoreProfile } from '../dto/scoring.contract.js';

/**
 * Every fact key a reason or a signal answer may cite. Keys are the request's
 * field names (`site.*` = site facts). The model sees the facts under exactly
 * these keys, and a citation is accepted only if that fact was given.
 */
export const ALL_FACT_KEYS = [
  'name',
  'primaryType',
  'types',
  'rating',
  'userRatingCount',
  'website',
  'domain',
  'site.status',
  'site.emailsCount',
  'site.bookingTools',
  'site.adPixels',
  'site.socials',
  'site.hasVideo',
  'site.mobileReady',
  'site.footerYear',
  'site.platform',
  'siteText',
] as const;
export type FactKey = (typeof ALL_FACT_KEYS)[number];

/** A place as the model sees it: a short ref instead of the long Google id. */
export interface PromptPlace {
  ref: string;
  placeId: string;
  /** only the facts we have; `website: null` means "no website listed" */
  facts: Record<string, unknown>;
  /** fact keys present in `facts`, i.e. what may be cited */
  factKeys: ReadonlySet<FactKey>;
}

export function toPromptPlace(place: ScorePlace, index: number): PromptPlace {
  const site = place.site
    ? dropEmpty({
        status: place.site.status,
        emailsCount: place.site.emailsCount,
        bookingTools: place.site.bookingTools,
        adPixels: place.site.adPixels,
        socials: place.site.socials,
        hasVideo: place.site.hasVideo,
        mobileReady: place.site.mobileReady,
        footerYear: place.site.footerYear,
        platform: place.site.platform,
      })
    : undefined;

  const facts = {
    ...dropEmpty({
      name: place.name,
      primaryType: place.primaryType,
      types: place.types.length ? place.types : undefined,
      rating: place.rating,
      userRatingCount: place.userRatingCount,
    }),
    // Places lists the website when there is one, so "none" is a fact too
    website: place.website ?? null,
    ...dropEmpty({ domain: place.domain, site, siteText: place.siteText }),
  };

  return {
    ref: `p${index + 1}`,
    placeId: place.placeId,
    facts,
    factKeys: collectFactKeys(facts),
  };
}

/** Signals the model must answer: everything not weighted `ignore`. */
export function signalsToAnswer(profile: ScoreProfile): string[] {
  return Object.entries(profile.signals)
    .filter(([, weight]) => weight !== 'ignore')
    .map(([id]) => id)
    .sort();
}

function collectFactKeys(facts: Record<string, unknown>): Set<FactKey> {
  const present = new Set<string>(Object.keys(facts));
  const site = facts.site as Record<string, unknown> | undefined;
  if (site) {
    present.delete('site');
    for (const key of Object.keys(site)) present.add(`site.${key}`);
  }
  return new Set(ALL_FACT_KEYS.filter((k) => present.has(k)));
}

/** Removes null/undefined/blank values: an absent fact is unknown, not "no". */
function dropEmpty(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).filter(
      ([, v]) => v !== null && v !== undefined && v !== '',
    ),
  );
}
