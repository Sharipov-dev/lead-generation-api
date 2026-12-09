/** Product token we answer to in robots.txt (`User-agent: LeadScoutBot`). */
export const BOT_NAME = 'LeadScoutBot';

/** Honest User-Agent sent with every request (pages and robots.txt). */
export const USER_AGENT = `${BOT_NAME}/0.1 (+https://leadscout.app/bot)`;

/** A domain analysed less than this long ago (30 days) is not fetched again. */
export const SITE_ANALYSIS_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Per-page timeout, body included. */
export const PAGE_TIMEOUT_MS = 10_000;
/** Bytes read from a page body; the rest is dropped. */
export const PAGE_MAX_BYTES = 1_500_000;

export const ROBOTS_TIMEOUT_MS = 5_000;
export const ROBOTS_MAX_BYTES = 500_000;

/** Cleaned home-page text shorter than this means the site needs JavaScript. */
export const THIN_TEXT_CHARS = 800;

/** Cap of the cleaned text stored for AI scoring (all pages together). */
export const MAX_TEXT_CHARS = 12_000;
/** Cap per extra page (contact, booking), so the home page keeps most of the budget. */
export const MAX_EXTRA_PAGE_TEXT_CHARS = 2_500;

/** Emails kept per page and per site. */
export const MAX_EMAILS = 20;

export const DEFAULT_ANALYZE_CONCURRENCY = 8;
