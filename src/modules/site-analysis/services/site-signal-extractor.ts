/**
 * Signals read from raw HTML with regexes and string work only (no DOM, no
 * JavaScript). Every function is pure; `extractSiteSignals` combines them for
 * all fetched pages of a site.
 */
import {
  MAX_EXTRA_PAGE_TEXT_CHARS,
  MAX_TEXT_CHARS,
} from '../site-analysis.constants.js';

export type PageKind = 'home' | 'contact' | 'booking';

export interface PageHtml {
  kind: PageKind;
  url: string;
  html: string;
}

export const SOCIAL_NETWORKS = [
  'facebook',
  'instagram',
  'linkedin',
  'tiktok',
  'youtube',
  'x',
] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
export type Socials = Partial<Record<SocialNetwork, string>>;

export interface SiteSignals {
  platform: string | null;
  emails: string[];
  socials: Socials;
  bookingTools: string[];
  adPixels: string[];
  hasVideo: boolean;
  mobileReady: boolean | null;
  footerYear: number | null;
  text: string | null;
  textTokens: number | null;
}

// ---------------------------------------------------------------------------
// HTML helpers

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '©',
  reg: '®',
  trade: '™',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  bull: '•',
  middot: '·',
  deg: '°',
  times: '×',
  commat: '@',
  period: '.',
  agrave: 'à',
  acirc: 'â',
  ccedil: 'ç',
  eacute: 'é',
  egrave: 'è',
  ecirc: 'ê',
  euml: 'ë',
  icirc: 'î',
  iuml: 'ï',
  ocirc: 'ô',
  ugrave: 'ù',
  ucirc: 'û',
  Eacute: 'É',
};

export function decodeEntities(value: string): string {
  return value.replace(
    /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{1,8}));/gi,
    (match, dec?: string, hex?: string, name?: string) => {
      if (dec || hex) {
        const code = dec ? Number(dec) : parseInt(hex!, 16);
        return code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : match;
      }
      return (
        NAMED_ENTITIES[name!] ?? NAMED_ENTITIES[name!.toLowerCase()] ?? match
      );
    },
  );
}

/** Attributes of one tag's source (`<meta name="x" content='y'>`). */
export function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
  for (const m of tag.matchAll(re)) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

function metaTags(html: string): Record<string, string>[] {
  return [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) =>
    parseAttributes(m[0]),
  );
}

const INVISIBLE_BLOCKS =
  /<(script|style|noscript|template|svg|iframe|object|canvas|select)\b[\s\S]*?<\/\1\s*>/gi;
const BLOCK_TAGS =
  /<\/?(?:p|div|li|ul|ol|h[1-6]|tr|table|section|article|header|footer|aside|main|blockquote|address|dd|dt|dl|form|label|figcaption|br|hr)\b[^>]*>/gi;

/** Text lines of the body (tags, scripts and styles removed, whitespace collapsed). */
function textLines(html: string, { dropNav }: { dropNav: boolean }): string[] {
  let s = html.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<head\b[\s\S]*?<\/head\s*>/i, ' ');
  s = s.replace(INVISIBLE_BLOCKS, ' ');
  if (dropNav) s = s.replace(/<nav\b[\s\S]*?<\/nav\s*>/gi, ' ');
  // Source line breaks are just spaces; block tags make the lines.
  s = s
    .replace(/\s+/g, ' ')
    .replace(BLOCK_TAGS, '\n')
    .replace(/<[^>]*>/g, ' ');
  s = decodeEntities(s);
  return s
    .split('\n')
    .map((line) => line.replace(/(?:\s|\u200b|\u200c|\u200d)+/g, ' ').trim())
    .filter(Boolean);
}

function title(html: string): string | undefined {
  const raw = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html)?.[1];
  const value = raw && decodeEntities(raw).replace(/\s+/g, ' ').trim();
  return value || undefined;
}

function metaDescription(html: string): string | undefined {
  const tag = metaTags(html).find(
    (a) =>
      a.name?.toLowerCase() === 'description' ||
      a.property?.toLowerCase() === 'og:description',
  );
  const value = tag?.content?.replace(/\s+/g, ' ').trim();
  return value || undefined;
}

/**
 * Visible text for AI scoring: title, meta description and body text without
 * scripts, styles and `<nav>` menus; whitespace collapsed, repeated lines
 * dropped. Not capped (see `extractSiteSignals`).
 */
export function extractVisibleText(html: string): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const line of [
    title(html),
    metaDescription(html),
    ...textLines(html, { dropNav: true }),
  ]) {
    if (!line || seen.has(line)) continue;
    seen.add(line);
    lines.push(line);
  }
  return lines.join('\n');
}

/** Cuts at a word boundary, at most `max` chars. */
export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.search(/\s\S*$/);
  return (lastSpace > max * 0.8 ? cut.slice(0, lastSpace) : cut).trimEnd();
}

export interface PageLink {
  url: string;
  text: string;
}

/** `<a href>` links resolved against the page URL (or `<base href>`), http(s) only. */
export function extractLinks(html: string, pageUrl: string): PageLink[] {
  const baseHref = /<base\b[^>]*>/i.exec(html);
  let base = pageUrl;
  if (baseHref) {
    const href = parseAttributes(baseHref[0]).href;
    try {
      if (href) base = new URL(href, pageUrl).toString();
    } catch {
      // keep the page URL
    }
  }

  const links: PageLink[] = [];
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const attrs = parseAttributes(m[1]);
    if (!attrs.href) continue;
    let url: URL;
    try {
      url = new URL(attrs.href.trim(), base);
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    url.hash = '';
    const text = [
      decodeEntities(m[2].replace(/<[^>]*>/g, ' ')),
      attrs['aria-label'],
      attrs.title,
    ]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    links.push({ url: url.toString(), text });
  }
  return links;
}

// ---------------------------------------------------------------------------
// Emails

const EMAIL_IN_TEXT =
  /[a-z0-9][a-z0-9._%+-]{0,63}@(?:[a-z0-9-]+\.)+[a-z]{2,24}/gi;
const VALID_EMAIL =
  /^[a-z0-9][a-z0-9._%+-]*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/;
const FILE_SUFFIX =
  /\.(?:png|jpe?g|gif|svg|webp|avif|ico|bmp|tiff?|css|js|json|woff2?|ttf|eot|otf|mp4|webm|mov|pdf)$/;
const NOISE_DOMAINS = [
  'example.com',
  'example.org',
  'example.net',
  'domain.com',
  'yourdomain.com',
  'yoursite.com',
  'yourwebsite.com',
  'website.com',
  'mysite.com',
  'email.com',
  'company.com',
  'test.com',
  'sentry.io',
  'sentry-next.wixpress.com',
  'wixpress.com',
  'wix.com',
  'godaddy.com',
  'squarespace.com',
];
const PLACEHOLDER_LOCALS = new Set([
  'you',
  'your',
  'yourname',
  'your.name',
  'name',
  'user',
  'username',
  'email',
  'someone',
  'firstname.lastname',
  'first.last',
  'john.doe',
  'jane.doe',
  'johndoe',
  'janedoe',
]);

function isNoiseEmail(email: string): boolean {
  const [local, domain] = email.split('@');
  return (
    email.length > 80 ||
    FILE_SUFFIX.test(email) ||
    /@\d+x\./.test(email) || // logo@2x.png-like
    /^[0-9a-f]{16,}$/.test(local) || // sentry / tracking keys
    PLACEHOLDER_LOCALS.has(local) ||
    domain.startsWith('example.') ||
    NOISE_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))
  );
}

/** Cloudflare "email protection": hex string, first byte is the XOR key. */
export function decodeCloudflareEmail(hex: string): string {
  const key = parseInt(hex.slice(0, 2), 16);
  let out = '';
  for (let i = 2; i + 1 < hex.length; i += 2) {
    out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  }
  return out;
}

function safeDecodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Emails from `mailto:` links, Cloudflare-protected links and the page source. */
export function extractEmails(html: string): string[] {
  const candidates: string[] = [];
  for (const m of html.matchAll(/mailto:([^"'?\s<>]+)/gi)) {
    candidates.push(safeDecodeUri(decodeEntities(m[1])));
  }
  for (const m of html.matchAll(/data-cfemail=["']([0-9a-f]{4,})["']/gi)) {
    candidates.push(decodeCloudflareEmail(m[1]));
  }
  for (const m of html.matchAll(
    /\/cdn-cgi\/l\/email-protection#([0-9a-f]{4,})/gi,
  )) {
    candidates.push(decodeCloudflareEmail(m[1]));
  }
  // JSON-escaped sources: `@` is "@", other escapes (`>`) are separators.
  const source = decodeEntities(
    html.replace(/\\u0040/gi, '@').replace(/\\u[0-9a-f]{4}|\\[nrt]/gi, ' '),
  );
  for (const m of source.matchAll(EMAIL_IN_TEXT)) candidates.push(m[0]);

  const emails: string[] = [];
  for (const raw of candidates) {
    const email = raw.trim().toLowerCase().replace(/\.+$/, '');
    if (
      !VALID_EMAIL.test(email) ||
      isNoiseEmail(email) ||
      emails.includes(email)
    )
      continue;
    emails.push(email);
    if (emails.length >= 20) break;
  }
  return emails;
}

// ---------------------------------------------------------------------------
// Socials

interface SocialPattern {
  network: SocialNetwork;
  host: string;
  re: RegExp;
  /** First path segment values that are not a profile. */
  skip?: Set<string>;
}

const URL_TAIL = String.raw`[^\s"'<>\\)\]]+`;

const SOCIAL_PATTERNS: SocialPattern[] = [
  {
    network: 'facebook',
    host: 'facebook.com',
    re: new RegExp(
      String.raw`\/\/(?:www\.|m\.|web\.|[a-z]{2}-[a-z]{2}\.)?(?:facebook|fb)\.com\/(${URL_TAIL})`,
      'gi',
    ),
    skip: new Set([
      'sharer',
      'sharer.php',
      'share',
      'share.php',
      'dialog',
      'plugins',
      'tr',
      'login',
      'login.php',
      'policy',
      'policy.php',
      'policies',
      'privacy',
      'help',
      'legal',
      'business',
      'ads',
      'events',
      'hashtag',
      'watch',
      'photo.php',
      'photo',
      'v2.0',
      '2008',
    ]),
  },
  {
    network: 'instagram',
    host: 'instagram.com',
    re: new RegExp(
      String.raw`\/\/(?:www\.)?instagram\.com\/(${URL_TAIL})`,
      'gi',
    ),
    skip: new Set([
      'p',
      'reel',
      'reels',
      'explore',
      'accounts',
      'stories',
      'tv',
      'about',
      'developer',
      'legal',
      'embed.js',
    ]),
  },
  {
    network: 'linkedin',
    host: 'linkedin.com',
    re: new RegExp(
      String.raw`\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/((?:company|in|school|showcase)\/${URL_TAIL})`,
      'gi',
    ),
  },
  {
    network: 'tiktok',
    host: 'tiktok.com',
    re: /\/\/(?:www\.)?tiktok\.com\/(@[\w.-]+)/gi,
  },
  {
    network: 'youtube',
    host: 'youtube.com',
    re: /\/\/(?:www\.|m\.)?youtube\.com\/((?:channel|c|user)\/[\w.-]+|@[\w.-]+)/gi,
  },
  {
    network: 'x',
    host: 'x.com',
    re: /\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/(?:#!\/)?([A-Za-z0-9_]{1,15})(?![A-Za-z0-9_.])/gi,
    skip: new Set([
      'share',
      'intent',
      'home',
      'i',
      'hashtag',
      'search',
      'widgets',
      'privacy',
      'tos',
      'login',
      'signup',
      'explore',
      'settings',
      'compose',
    ]),
  },
];

function canonicalSocial(
  pattern: SocialPattern,
  tail: string,
): string | undefined {
  const decoded = decodeEntities(tail);
  const [pathPart, query = ''] = decoded.split(/[?#]/, 2);
  const path = pathPart.replace(/\/+$/, '');
  const first = path.split('/')[0].toLowerCase();
  if (!first || pattern.skip?.has(first)) return undefined;
  // facebook.com/profile.php?id=123 — the id is the profile.
  if (pattern.network === 'facebook' && first === 'profile.php') {
    const id = /(?:^|&)id=(\d+)/.exec(query)?.[1];
    return id ? `https://facebook.com/profile.php?id=${id}` : undefined;
  }
  return `https://${pattern.host}/${path}`;
}

/** First profile link per network, as `https://<network host>/<path>`. */
export function extractSocials(html: string): Socials {
  const source = html.replace(/\\\//g, '/');
  const socials: Socials = {};
  for (const pattern of SOCIAL_PATTERNS) {
    for (const m of source.matchAll(pattern.re)) {
      const url = canonicalSocial(pattern, m[1]);
      if (url) {
        socials[pattern.network] = url;
        break;
      }
    }
  }
  return socials;
}

// ---------------------------------------------------------------------------
// Booking tools, ad pixels, video, viewport, footer year, platform

const BOOKING_TOOLS: [string, RegExp][] = [
  ['calendly', /calendly\.com\//i],
  ['booksy', /booksy\.com/i],
  ['fresha', /fresha\.com|shedul\.com/i],
  ['jane', /janeapp\.com/i],
  ['opentable', /opentable\.(?:com|ca)\b/i],
  ['square', /squareup\.com\/appointments|square\.site\/book/i],
  ['acuity', /acuityscheduling\.com|[\w-]+\.as\.me\b/i],
  ['setmore', /setmore\.com/i],
  ['vagaro', /vagaro\.com/i],
  ['mindbody', /mindbodyonline\.com|healcode\.com|mindbody\.io/i],
  ['simplybook', /simplybook\.(?:me|it)/i],
  ['nexhealth', /nexhealth\.com/i],
  ['localmed', /localmed\.com/i],
  ['dentrix', /dentrix(?:ascend)?\.com/i],
  ['zocdoc', /zocdoc\.com/i],
  ['jobber', /getjobber\.com/i],
  ['housecallpro', /housecallpro\.com/i],
];

const GENERIC_BOOKING_TEXT =
  /\b(?:book\s+(?:now|online|an?\s+appointment|appointments?|your\s+(?:appointment|visit|consultation)|a\s+(?:visit|consultation|free\s+consultation))|schedule\s+(?:an?\s+|your\s+)?(?:appointment|visit|consultation)|request\s+an?\s+appointment|online\s+booking|prendre\s+rendez-vous|r[ée]servez?\s+en\s+ligne)/i;

/**
 * Known booking widgets/links found anywhere in the source. `generic` is
 * returned only when no known tool is found but the visible text (menus
 * included) offers online booking ("Book online", "Book an appointment").
 */
export function detectBookingTools(html: string): string[] {
  const tools = BOOKING_TOOLS.filter(([, re]) => re.test(html)).map(
    ([id]) => id,
  );
  if (tools.length > 0) return tools;
  const text = textLines(html, { dropNav: false }).join('\n');
  return GENERIC_BOOKING_TEXT.test(text) ? ['generic'] : [];
}

const AD_PIXELS: [string, RegExp][] = [
  [
    'google_ads',
    /\bAW-\d{6,}\b|googleadservices\.com\/pagead\/conversion|googleads\.g\.doubleclick\.net/,
  ],
  ['gtm', /googletagmanager\.com\/gtm\.js|\bGTM-[A-Z0-9]{4,}\b/],
  [
    'meta',
    /connect\.facebook\.net\/[^"'\s]*\/fbevents\.js|fbq\(\s*['"]init['"]|facebook\.com\/tr\?id=/,
  ],
  ['tiktok', /analytics\.tiktok\.com|\bttq\.load\(/],
  [
    'linkedin',
    /snap\.licdn\.com\/li\.lms-analytics|_linkedin_partner_id|px\.ads\.linkedin\.com/,
  ],
];

/** Ad / tag pixels: google_ads (gtag AW-), gtm, meta (fbq), tiktok, linkedin. */
export function detectAdPixels(html: string): string[] {
  return AD_PIXELS.filter(([, re]) => re.test(html)).map(([id]) => id);
}

const VIDEO_EMBED =
  /<video[\s>]|youtube(?:-nocookie)?\.com\/embed\/|player\.vimeo\.com\/video\/|fast\.wistia\.(?:net|com)|wistia\.com\/embed|loom\.com\/embed\//i;

export function detectVideo(html: string): boolean {
  return VIDEO_EMBED.test(html);
}

/** `<meta name="viewport" content="width=device-width, …">`. */
export function isMobileReady(html: string): boolean {
  return metaTags(html).some(
    (a) =>
      a.name?.toLowerCase() === 'viewport' &&
      /width\s*=\s*device-width/i.test(a.content ?? ''),
  );
}

const COPYRIGHT_YEAR =
  /(?:©|&copy;?|\(c\)|copyright)[^\d\n]{0,40}?((?:19|20)\d{2})(?:\s*[-–—]\s*((?:19|20)\d{2}))?/gi;

/**
 * Year of the last `© 2024` / `Copyright 2019–2025` notice on the page (the
 * end of a range). Many sites print the current year automatically, so this
 * is a weak "outdated site" signal.
 */
export function extractFooterYear(
  html: string,
  now = new Date(),
): number | null {
  const text = textLines(html, { dropNav: false }).join('\n');
  const maxYear = now.getFullYear() + 1;
  let year: number | null = null;
  for (const m of text.matchAll(COPYRIGHT_YEAR)) {
    const value = Number(m[2] ?? m[1]);
    if (value >= 1995 && value <= maxYear) year = value;
  }
  return year;
}

const GENERATOR_PLATFORMS: [string, RegExp][] = [
  ['wordpress', /wordpress/i],
  ['wix', /wix\.com/i],
  ['squarespace', /squarespace/i],
  ['webflow', /webflow/i],
  ['shopify', /shopify/i],
  ['godaddy', /go\s*daddy|starfield/i],
  ['weebly', /weebly/i],
  ['nextjs', /next\.js/i],
];

const PLATFORM_FINGERPRINTS: [string, RegExp][] = [
  [
    'wix',
    /static\.wixstatic\.com|static\.parastorage\.com|wix-warmup-data|_wixCIDX/i,
  ],
  [
    'squarespace',
    /static1\.squarespace\.com|assets\.squarespace\.com|<!-- This is Squarespace\. -->|SQUARESPACE_CONTEXT/i,
  ],
  [
    'webflow',
    /data-wf-page=|data-wf-site=|assets\.website-files\.com|cdn\.prod\.website-files\.com/i,
  ],
  ['wordpress', /\/wp-content\/|\/wp-includes\/|\/wp-json\//i],
  ['shopify', /cdn\.shopify\.com|Shopify\.theme|\.myshopify\.com/i],
  ['weebly', /editmysite\.com|weebly\.com/i],
  ['godaddy', /img\d*\.wsimg\.com|GoDaddy Website Builder/i],
  ['nextjs', /id=["']__NEXT_DATA__["']|\/_next\/static\//i],
];

/** wordpress | wix | squarespace | shopify | webflow | godaddy | weebly | nextjs, else null. */
export function detectPlatform(html: string): string | null {
  for (const meta of metaTags(html)) {
    if (meta.name?.toLowerCase() !== 'generator' || !meta.content) continue;
    const hit = GENERATOR_PLATFORMS.find(([, re]) => re.test(meta.content));
    if (hit) return hit[0];
  }
  return PLATFORM_FINGERPRINTS.find(([, re]) => re.test(html))?.[0] ?? null;
}

// ---------------------------------------------------------------------------
// All pages together

const PAGE_LABELS: Record<PageKind, string> = {
  home: 'Home page',
  contact: 'Contact page',
  booking: 'Booking page',
};

/**
 * Text of all pages for AI scoring, capped at `MAX_TEXT_CHARS`. Each extra
 * page gets at most `MAX_EXTRA_PAGE_TEXT_CHARS`; the home page gets the rest.
 */
export function combinePageTexts(
  pages: { kind: PageKind; text: string }[],
): string {
  const home = pages.find((p) => p.kind === 'home');
  const extras = pages
    .filter((p) => p !== home && p.text)
    .map(
      (p) =>
        `## ${PAGE_LABELS[p.kind]}\n${truncateText(p.text, MAX_EXTRA_PAGE_TEXT_CHARS)}`,
    );
  const extrasLength = extras.reduce((sum, e) => sum + e.length + 2, 0);
  const parts: string[] = [];
  if (home?.text) {
    const budget = Math.max(
      MAX_TEXT_CHARS - extrasLength - 20,
      MAX_TEXT_CHARS / 2,
    );
    parts.push(`## ${PAGE_LABELS.home}\n${truncateText(home.text, budget)}`);
  }
  parts.push(...extras);
  return truncateText(parts.join('\n\n'), MAX_TEXT_CHARS);
}

/** Rough token count for budgeting: about 4 characters per token. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Signals of a site from its fetched pages. Emails, booking tools and pixels
 * are merged across pages; socials take the first page that has each one;
 * platform, viewport and footer year come from the home page.
 */
export function extractSiteSignals(
  pages: PageHtml[],
  now = new Date(),
): SiteSignals {
  const home = pages.find((p) => p.kind === 'home') ?? pages[0];
  if (!home) {
    return {
      platform: null,
      emails: [],
      socials: {},
      bookingTools: [],
      adPixels: [],
      hasVideo: false,
      mobileReady: null,
      footerYear: null,
      text: null,
      textTokens: null,
    };
  }

  const emails: string[] = [];
  const socials: Socials = {};
  const bookingTools: string[] = [];
  const adPixels: string[] = [];
  const addAll = (target: string[], values: string[]) => {
    for (const v of values) if (!target.includes(v)) target.push(v);
  };

  for (const page of pages) {
    addAll(emails, extractEmails(page.html));
    for (const [network, url] of Object.entries(extractSocials(page.html))) {
      socials[network as SocialNetwork] ??= url;
    }
    addAll(bookingTools, detectBookingTools(page.html));
    addAll(adPixels, detectAdPixels(page.html));
  }
  // `generic` only means "no known tool"; drop it once a page names a tool.
  const tools =
    bookingTools.length > 1
      ? bookingTools.filter((t) => t !== 'generic')
      : bookingTools;

  const text = combinePageTexts(
    pages.map((p) => ({ kind: p.kind, text: extractVisibleText(p.html) })),
  );

  return {
    platform:
      detectPlatform(home.html) ??
      pages.map((p) => detectPlatform(p.html)).find(Boolean) ??
      null,
    emails: emails.slice(0, 20),
    socials,
    bookingTools: tools,
    adPixels,
    hasVideo: pages.some((p) => detectVideo(p.html)),
    mobileReady: isMobileReady(home.html),
    footerYear: extractFooterYear(home.html, now),
    text: text || null,
    textTokens: text ? estimateTokens(text) : null,
  };
}
