/**
 * Which "website" values get analysed, and under which cache key (domain).
 *
 * Social profiles, link pages, Google pages and directories are not the
 * business's own site: we don't fetch them, `resolveSiteTarget` returns null
 * and the caller treats the place as "no own website".
 */

/** Not a business's own site: never fetched. */
export const NON_SITE_HOSTS: readonly string[] = [
  // social
  'facebook.com',
  'fb.com',
  'fb.me',
  'm.me',
  'instagram.com',
  'twitter.com',
  'x.com',
  'threads.net',
  'tiktok.com',
  'linkedin.com',
  'youtube.com',
  'youtu.be',
  'pinterest.com',
  'snapchat.com',
  'nextdoor.com',
  'wa.me',
  'whatsapp.com',
  // link-in-bio pages
  'linktr.ee',
  'beacons.ai',
  'bio.link',
  'linkin.bio',
  // Google (sites.google.com, business profiles, maps links)
  'g.page',
  'goo.gl',
  'business.site',
  // directories / review sites
  'yelp.com',
  'yelp.ca',
  'yellowpages.ca',
  'yellowpages.com',
  'homestars.com',
  'houzz.com',
  'houzz.ca',
  'bbb.org',
  'ratemds.com',
  'tripadvisor.com',
  'tripadvisor.ca',
];

/**
 * Shared site-builder hosts: each subdomain is a different business, so the
 * full host is the cache key (`foo.wixsite.com`, not `wixsite.com`).
 */
export const SHARED_SITE_HOSTS: readonly string[] = [
  'wixsite.com',
  'wixstudio.io',
  'editorx.io',
  'squarespace.com',
  'wordpress.com',
  'blogspot.com',
  'weebly.com',
  'webflow.io',
  'godaddysites.com',
  'myshopify.com',
  'square.site',
  'carrd.co',
  'netlify.app',
  'vercel.app',
  'github.io',
];

// Second-level labels under a 2-letter TLD that are public suffixes
// (`foo.co.uk`, `foo.on.ca`).
const PUBLIC_SECOND_LEVEL = new Set([
  'co',
  'com',
  'net',
  'org',
  'ac',
  'gov',
  'edu',
  'ab',
  'bc',
  'mb',
  'nb',
  'nl',
  'ns',
  'nt',
  'nu',
  'on',
  'pe',
  'qc',
  'sk',
  'yk',
]);

export interface SiteTarget {
  /** Cache key: registrable domain, or the full host on shared builders. */
  domain: string;
  /** URL to fetch (scheme added when missing). */
  url: string;
}

function matchesHost(
  host: string,
  list: readonly string[],
): string | undefined {
  return list.find((p) => host === p || host.endsWith(`.${p}`));
}

export function isNonSiteHost(host: string): boolean {
  return (
    matchesHost(host, NON_SITE_HOSTS) !== undefined ||
    /(?:^|\.)google\.[a-z]{2,3}(?:\.[a-z]{2})?$/.test(host)
  );
}

/** Lowercase host without `www.` and trailing dot; null when unparseable. */
export function parseWebsite(
  website: string,
): { url: URL; host: string } | null {
  const raw = website.trim();
  if (!raw) return null;
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`,
    );
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname
      .toLowerCase()
      .replace(/\.$/, '')
      .replace(/^www\d*\./, '');
    if (!host.includes('.') || /^[\d.]+$/.test(host) || host.startsWith('['))
      return null;
    return { url, host };
  } catch {
    return null;
  }
}

/** `https://www.Foo.com/x` → `foo.com`; `a.foo.co.uk` → `foo.co.uk`. */
export function registrableDomain(host: string): string {
  const shared = matchesHost(host, SHARED_SITE_HOSTS);
  if (shared) return host;
  const labels = host.split('.');
  const tld = labels[labels.length - 1];
  const sld = labels[labels.length - 2];
  const take =
    labels.length >= 3 && tld.length === 2 && PUBLIC_SECOND_LEVEL.has(sld)
      ? 3
      : 2;
  return labels.slice(-take).join('.');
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
    domain: registrableDomain(parsed.host),
    url: parsed.url.toString(),
  };
}

/** Same site = same registrable domain (`www.` / `shop.` subdomains included). */
export function isSameSite(a: string, b: string): boolean {
  const pa = parseWebsite(a);
  const pb = parseWebsite(b);
  return (
    !!pa && !!pb && registrableDomain(pa.host) === registrableDomain(pb.host)
  );
}
