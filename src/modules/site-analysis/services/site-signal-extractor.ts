import {
  MAX_EMAILS,
  MAX_EXTRA_PAGE_TEXT_CHARS,
  MAX_TEXT_CHARS,
} from '../site-analysis.constants.js';
import { extractEmails } from './emails.js';
import { extractVisibleText } from './html.js';
import {
  detectAdPixels,
  detectBookingTools,
  detectPlatform,
  detectVideo,
  extractFooterYear,
  isMobileReady,
} from './page-signals.js';
import { extractSocials, type Socials } from './socials.js';

export type PageKind = 'home' | 'contact' | 'booking';

export interface PageHtml {
  kind: PageKind;
  url: string;
  html: string;
}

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

const PAGE_LABELS: Record<PageKind, string> = {
  home: 'Home page',
  contact: 'Contact page',
  booking: 'Booking page',
};

/** Cuts at a word boundary, at most `max` chars. */
export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.search(/\s\S*$/);
  return (lastSpace > max * 0.8 ? cut.slice(0, lastSpace) : cut).trimEnd();
}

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
      socials[network as keyof Socials] ??= url;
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
    emails: emails.slice(0, MAX_EMAILS),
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
