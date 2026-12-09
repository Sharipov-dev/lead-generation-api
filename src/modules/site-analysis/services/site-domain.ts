/**
 * Which "website" values get analysed, and under which cache key (domain).
 *
 * Social profiles, link pages, Google pages, directories and booking pages
 * are not the business's own site (`isNonSiteHost`): we don't fetch them,
 * `resolveSiteTarget` returns null and the caller treats the place as
 * "no own website".
 */
import {
  isNonSiteHost,
  isSharedSiteHost,
  parseWebsite,
  registrableDomain,
} from '../../../common/utils/domains.js';

export interface SiteTarget {
  /** Cache key: registrable domain, or the full host on shared builders. */
  domain: string;
  /** URL to fetch (scheme added when missing). */
  url: string;
}

/** Cache key of a site: its registrable domain, or the full host on shared builders. */
function siteKey(host: string): string {
  return isSharedSiteHost(host) ? host : registrableDomain(host);
}

const TRACKING_PARAM = /^(?:utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid)$/i;

/** What to fetch and how to cache it, or null for social/directory/invalid values. */
export function resolveSiteTarget(website: string): SiteTarget | null {
  const parsed = parseWebsite(website);
  if (!parsed || isNonSiteHost(parsed.host)) return null;
  parsed.url.hash = '';
  // Google listings add `?utm_source=GMB_Listing…`: tracking only, drop it.
  for (const key of Array.from(parsed.url.searchParams.keys())) {
    if (TRACKING_PARAM.test(key)) parsed.url.searchParams.delete(key);
  }
  return {
    domain: siteKey(parsed.host),
    url: parsed.url.toString(),
  };
}

/** Same site = same registrable domain (`www.` / `shop.` subdomains included). */
export function isSameSite(a: string, b: string): boolean {
  const pa = parseWebsite(a);
  const pb = parseWebsite(b);
  return !!pa && !!pb && siteKey(pa.host) === siteKey(pb.host);
}

/** Cache key of a website (see `resolveSiteTarget`), or null when it is not analysed. */
export function siteDomain(website: string): string | null {
  return resolveSiteTarget(website)?.domain ?? null;
}
