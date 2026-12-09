/** Signals of one page: booking tools, ad pixels, video, viewport, footer year, platform. */
import { metaTags, textLines } from './html.js';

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
