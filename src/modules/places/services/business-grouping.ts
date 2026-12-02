/**
 * Merges Google Places listings that are really one business.
 *
 * Google lists a clinic and each of its practitioners separately, with the
 * same phone and address ("Mimico Dental Office" + "Dr. Mark Douglas"). Users
 * pay per shown business, so such listings are grouped and shown once.
 *
 * Two listings are the same business when they share a normalized phone
 * number, OR share a website registrable domain (social / platform hosts
 * excluded) AND the same normalized street address. Grouping is transitive.
 *
 * A chain — one domain at several different addresses — is NOT merged; use
 * `findChains()` to detect it.
 */

/** Minimal listing shape the grouping works on (see `toBusinessListing`). */
export interface BusinessListing {
  id: string;
  name: string;
  phone?: string;
  website?: string;
  address?: string;
  reviewCount?: number;
}

export interface BusinessGroup {
  /** The listing shown to the user for this business. */
  primary: BusinessListing;
  /** All listings of the business, primary included, in input order. */
  listings: BusinessListing[];
}

export interface Chain {
  domain: string;
  /** Distinct normalized addresses the domain was seen at, sorted. */
  addresses: string[];
  listingIds: string[];
}

/** A domain seen at this many distinct addresses or more is a chain. */
export const CHAIN_MIN_LOCATIONS = 3;

/**
 * Hosts that are not a business's own website: social networks, link pages,
 * directories and site builders whose subdomains belong to different owners.
 * A host matches an entry when it equals it or is a subdomain of it.
 */
export const PLATFORM_HOSTS: readonly string[] = [
  // social
  'facebook.com',
  'fb.com',
  'fb.me',
  'instagram.com',
  'twitter.com',
  'x.com',
  'tiktok.com',
  'linkedin.com',
  'youtube.com',
  'youtu.be',
  'pinterest.com',
  'wa.me',
  'whatsapp.com',
  // link pages
  'linktr.ee',
  'beacons.ai',
  'carrd.co',
  'bio.link',
  // google (sites.google.com, business profiles, maps links)
  'google.com',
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
  // site builders / booking pages hosted on a shared domain
  'wixsite.com',
  'wix.com',
  'squarespace.com',
  'wordpress.com',
  'blogspot.com',
  'weebly.com',
  'godaddysites.com',
  'square.site',
  'webflow.io',
  'ueniweb.com',
  'janeapp.com',
  'vagaro.com',
  'fresha.com',
  'setmore.com',
  'calendly.com',
];

/** Second-level labels under a two-letter TLD that are not registrable on their own (co.uk, on.ca). */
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

const PERSON_CREDENTIALS = /\b(?:dds|dmd|bds|rdh|frcd|frcdc|msd|phd)\b/i;

// ---------------------------------------------------------------------------
// Normalization

/** Digits only; drops the North American country code 1. Too short → undefined. */
export function normalizePhone(phone: string | undefined): string | undefined {
  if (!phone) return undefined;
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  return digits.length >= 7 ? digits : undefined;
}

/** Lowercase hostname without `www.`, or undefined for an unparseable URL. */
export function websiteHost(website: string | undefined): string | undefined {
  const raw = website?.trim();
  if (!raw) return undefined;
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`,
    );
    const host = url.hostname
      .toLowerCase()
      .replace(/\.$/, '')
      .replace(/^www\./, '');
    return host.includes('.') ? host : undefined;
  } catch {
    return undefined;
  }
}

export function isPlatformHost(host: string): boolean {
  return PLATFORM_HOSTS.some((p) => host === p || host.endsWith(`.${p}`));
}

/**
 * Registrable domain of a business's own website (`https://www.Foo.com/x` →
 * `foo.com`, `a.foo.co.uk` → `foo.co.uk`). Social / platform hosts → undefined,
 * so they never link listings together.
 */
export function normalizeDomain(
  website: string | undefined,
): string | undefined {
  const host = websiteHost(website);
  if (!host || isPlatformHost(host) || /^[\d.]+$/.test(host)) return undefined;
  const labels = host.split('.');
  const tld = labels[labels.length - 1];
  const sld = labels[labels.length - 2];
  const take =
    labels.length >= 3 && tld.length === 2 && PUBLIC_SECOND_LEVEL.has(sld)
      ? 3
      : 2;
  return labels.slice(-take).join('.');
}

const UNIT_ONLY = /^(?:suite|ste|unit|apt|#)\s*\S+$/i;
// "Ste 709", "Unit 204", "#217", "Suite B", "2nd Floor" — the unit value must
// contain a digit or be a single letter, so "Ste-Catherine" survives.
const UNIT_PART =
  /(?:\b(?:suite|ste|unit|apt|apartment|room|rm|floor|fl|bldg|building)\b\.?|#)\s*(?:[\p{L}\p{N}]*\d[\p{L}\p{N}]*|\p{L}\b)|\b\d+(?:st|nd|rd|th)\s+(?:floor|fl)\b/giu;
// Canadian "unit-civic" prefix: "2-1500 Dundas St" → "1500 Dundas St".
const UNIT_PREFIX = /^[\p{L}\p{N}]+\s*-\s*(?=\d)/u;

/**
 * Street line of an address, comparable across listings: the first comma
 * segment that starts with a digit (skips "University City Mall, 75 …" and
 * "Unit 5, 123 …"), else the first segment; lowercase, without suite / unit
 * parts and punctuation. `1280 Finch Ave W Ste 709, North York, ON` →
 * `1280 finch ave w`.
 */
export function normalizeAddress(
  address: string | undefined,
): string | undefined {
  if (!address?.trim()) return undefined;
  const segments = address
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!segments.length) return undefined;
  const street =
    segments.find((s) => /^\d/.test(s.replace(UNIT_PREFIX, ''))) ??
    segments.find((s) => !UNIT_ONLY.test(s)) ??
    segments[0];
  const normalized = street
    .toLowerCase()
    .replace(UNIT_PREFIX, '')
    .replace(UNIT_PART, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized || undefined;
}

/** "Dr. Jane Doe", "Dr Jane Doe", "Doe J Dr", "Jane Doe DDS" → true. */
export function looksLikePerson(name: string): boolean {
  const n = name.trim();
  if (/^dr\.?\s/i.test(n)) return true;
  // surname-first listings: "Wolff M Dr; Salazar J Dr", "Arlin Murray L Dr Periodontist"
  if (/\bdr\.?\s*(?:$|[;,])/i.test(n)) return true;
  if (/\b\p{Lu}\.?\s+D[rR]\b/u.test(n)) return true;
  return PERSON_CREDENTIALS.test(n.replace(/\./g, ''));
}

// ---------------------------------------------------------------------------
// Grouping

class UnionFind {
  private readonly parent: number[];

  constructor(size: number) {
    this.parent = Array.from({ length: size }, (_, i) => i);
  }

  find(i: number): number {
    let root = i;
    while (this.parent[root] !== root) root = this.parent[root];
    while (this.parent[i] !== root) {
      const next = this.parent[i];
      this.parent[i] = root;
      i = next;
    }
    return root;
  }

  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    // keep the earliest index as root so group order follows input order
    if (ra !== rb) this.parent[Math.max(ra, rb)] = Math.min(ra, rb);
  }
}

/** Primary listing: not a person's name first, then most reviews, then input order. */
export function pickPrimary(listings: BusinessListing[]): BusinessListing {
  return listings
    .map((listing, index) => ({
      listing,
      index,
      person: looksLikePerson(listing.name),
    }))
    .sort(
      (a, b) =>
        Number(a.person) - Number(b.person) ||
        (b.listing.reviewCount ?? 0) - (a.listing.reviewCount ?? 0) ||
        a.index - b.index,
    )[0].listing;
}

/**
 * Groups listings into businesses (see the file comment for the rules).
 * Every listing ends up in exactly one group; groups follow input order.
 */
export function groupBusinesses(listings: BusinessListing[]): BusinessGroup[] {
  const uf = new UnionFind(listings.length);
  const firstByKey = new Map<string, number>();
  const link = (key: string, index: number) => {
    const first = firstByKey.get(key);
    if (first === undefined) firstByKey.set(key, index);
    else uf.union(first, index);
  };

  listings.forEach((listing, i) => {
    const phone = normalizePhone(listing.phone);
    if (phone) link(`phone:${phone}`, i);
    const domain = normalizeDomain(listing.website);
    const address = normalizeAddress(listing.address);
    if (domain && address) link(`site:${domain}|${address}`, i);
  });

  const byRoot = new Map<number, BusinessListing[]>();
  listings.forEach((listing, i) => {
    const root = uf.find(i);
    const group = byRoot.get(root);
    if (group) group.push(listing);
    else byRoot.set(root, [listing]);
  });

  return [...byRoot.values()].map((group) => ({
    primary: pickPrimary(group),
    listings: group,
  }));
}

/**
 * Domains (own websites only) present at `CHAIN_MIN_LOCATIONS` or more
 * distinct normalized addresses. Such listings are separate locations of a
 * chain, not duplicates, and `groupBusinesses` does not merge them by domain.
 */
export function findChains(
  listings: BusinessListing[],
  minLocations: number = CHAIN_MIN_LOCATIONS,
): Chain[] {
  const byDomain = new Map<
    string,
    { addresses: Set<string>; listingIds: string[] }
  >();
  for (const listing of listings) {
    const domain = normalizeDomain(listing.website);
    const address = normalizeAddress(listing.address);
    if (!domain || !address) continue;
    let entry = byDomain.get(domain);
    if (!entry)
      byDomain.set(domain, (entry = { addresses: new Set(), listingIds: [] }));
    entry.addresses.add(address);
    entry.listingIds.push(listing.id);
  }
  return [...byDomain.entries()]
    .filter(([, entry]) => entry.addresses.size >= minLocations)
    .map(([domain, entry]) => ({
      domain,
      addresses: [...entry.addresses].sort(),
      listingIds: entry.listingIds,
    }))
    .sort((a, b) => a.domain.localeCompare(b.domain));
}
