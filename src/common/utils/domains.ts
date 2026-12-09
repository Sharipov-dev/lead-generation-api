/**
 * What counts as a business's own website, and its domain. Shared by the
 * business grouping (same domain = same business) and the site analysis
 * (what to fetch, under which cache key), so both draw the same line.
 */

/**
 * Not a business's own site: social profiles, link pages, Google pages,
 * directories and booking pages. Never fetched, never links two listings.
 */
const NON_SITE_HOSTS: readonly string[] = [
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
  // Google (business profiles, maps links); google.* itself is matched below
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
  // booking pages: one host (or one path each) for thousands of businesses
  'janeapp.com',
  'vagaro.com',
  'fresha.com',
  'setmore.com',
  'calendly.com',
];

/**
 * Site builders where each subdomain is a different business: the site is the
 * full host (`foo.wixsite.com`), and the shared domain says nothing about who
 * owns it.
 */
const SHARED_SITE_HOSTS: readonly string[] = [
  'wixsite.com',
  'wix.com',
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
  'ueniweb.com',
  'netlify.app',
  'vercel.app',
  'github.io',
];

/** Second-level labels under a two-letter TLD that are not registrable on their own (`co.uk`, `on.ca`). */
const PUBLIC_SECOND_LEVEL = new Set([
  'co',
  'com',
  'net',
  'org',
  'gov',
  'edu',
  'ac',
  // Canadian provincial domains: foo.on.ca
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

/** `host` is one of `list` or a subdomain of one. */
function matchesHost(host: string, list: readonly string[]): boolean {
  return list.some((p) => host === p || host.endsWith(`.${p}`));
}

export function isNonSiteHost(host: string): boolean {
  return (
    matchesHost(host, NON_SITE_HOSTS) ||
    /(?:^|\.)google\.[a-z]{2,3}(?:\.[a-z]{2})?$/.test(host)
  );
}

export function isSharedSiteHost(host: string): boolean {
  return matchesHost(host, SHARED_SITE_HOSTS);
}

/**
 * A website value as a URL (scheme added when missing) and its host: lowercase,
 * without `www.` and the trailing dot. Null for anything that is not an
 * http(s) address of a named host (blank, other schemes, IP addresses).
 */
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

/** `shop.foo.com` → `foo.com`; `a.foo.co.uk` → `foo.co.uk`. */
export function registrableDomain(host: string): string {
  const labels = host.split('.');
  const tld = labels[labels.length - 1];
  const sld = labels[labels.length - 2];
  const take =
    labels.length >= 3 && tld.length === 2 && PUBLIC_SECOND_LEVEL.has(sld)
      ? 3
      : 2;
  return labels.slice(-take).join('.');
}
