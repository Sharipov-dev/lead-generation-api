import { Inject, Injectable } from '@nestjs/common';
import type { SiteFetchStatus } from '../../../generated/prisma/client.js';
import {
  BOT_NAME,
  PAGE_MAX_BYTES,
  PAGE_TIMEOUT_MS,
  ROBOTS_MAX_BYTES,
  ROBOTS_TIMEOUT_MS,
  THIN_TEXT_CHARS,
} from '../site-analysis.constants.js';
import {
  HTTP_GETTER,
  HttpGetError,
  type HttpGetResponse,
  type HttpGetter,
} from './http-getter.js';
import { isPathAllowed, parseRobots, type RobotsRule } from './robots.js';
import { isSameSite } from './site-domain.js';
import {
  extractLinks,
  extractVisibleText,
  parseAttributes,
  type PageKind,
  type PageLink,
} from './site-signal-extractor.js';

export interface FetchedPage {
  kind: PageKind;
  /** Final URL after redirects (the requested one when nothing came back). */
  url: string;
  /** HTTP status; null when there was no response. */
  status: number | null;
  /** HTML body; empty unless the page answered 2xx with HTML. */
  html: string;
  /** Why there is no HTML: `timeout`, `dns`, `tls`, `connection`, `http_404`… */
  error?: string;
}

export interface SiteFetchResult {
  status: SiteFetchStatus;
  /** Final home-page URL (after redirects). */
  url: string;
  /** HTTP status of the home page; null when it never answered. */
  httpStatus: number | null;
  /** Home page first. Only pages with `html` are worth extracting. */
  pages: FetchedPage[];
}

/** Same-site pages worth fetching besides the home page, in fetch order. */
const EXTRA_PAGES: {
  kind: Exclude<PageKind, 'home'>;
  path: RegExp;
  text: RegExp;
}[] = [
  {
    kind: 'contact',
    path: /contact|kontakt|nous-joindre|joindre|contactez|location|find-us|reach-us/i,
    text: /^\s*(?:contact(?:\s+us)?|get in touch|nous joindre|contactez[- ]nous|find us|locations?)\b/i,
  },
  {
    kind: 'booking',
    path: /book|appointment|schedule|reserv|rendez-vous|request-(?:a-)?(?:quote|estimate)|free-(?:quote|estimate)/i,
    text: /\b(?:book|appointment|schedule|reserv|rendez-vous|request (?:a )?(?:quote|estimate)|free (?:quote|estimate))/i,
  },
];

const NON_HTML_PATH =
  /\.(?:pdf|jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|mp4|mp3)$/i;

const BOT_WALL_BODY = [
  /<title>\s*Just a moment\.\.\.\s*<\/title>/i,
  /cf-browser-verification|cf_chl_opt|challenge-platform\/h\/[bg]\/orchestrate/i,
  /<title>\s*Attention Required! \| Cloudflare\s*<\/title>/i,
  /_Incapsula_Resource|Request unsuccessful\. Incapsula incident ID/i,
  /Sucuri WebSite Firewall - Access Denied/i,
  /captcha-delivery\.com|geo\.captcha-delivery/i, // DataDome
  /px-captcha|_pxCaptcha/i, // PerimeterX / HUMAN
  /<title>\s*(?:Access denied|Access Denied)\s*(?:\|[^<]*)?<\/title>/i,
  /DDoS protection by|Checking your browser before accessing/i,
];

/** Bot challenge pages (Cloudflare, Incapsula, Sucuri, DataDome, PerimeterX…). */
export function isBotWall(response: HttpGetResponse): boolean {
  if (response.headers['cf-mitigated'] === 'challenge') return true;
  // Challenge pages are small; a real page merely mentioning these words is not one.
  const head = response.body.slice(0, 50_000);
  return BOT_WALL_BODY.some((re) => re.test(head));
}

function isHtml(response: HttpGetResponse): boolean {
  const type = response.headers['content-type'];
  return !type || /html|xml|text\/plain/i.test(type);
}

function pathAndQuery(url: string): string {
  const u = new URL(url);
  return `${u.pathname}${u.search}`;
}

/**
 * Downloads a site the polite way: robots.txt once per origin, honest
 * User-Agent, 10 s and 1.5 MB per page, redirects followed. Fetches the home
 * page, then at most one contact page and one booking page linked from it.
 */
@Injectable()
export class SiteFetcher {
  constructor(@Inject(HTTP_GETTER) private readonly http: HttpGetter) {}

  async fetchSite(url: string): Promise<SiteFetchResult> {
    const robots = new Map<string, Promise<RobotsRule[]>>();
    const allowed = async (pageUrl: string) => {
      const origin = new URL(pageUrl).origin;
      let rules = robots.get(origin);
      if (!rules) {
        rules = this.loadRobots(origin);
        robots.set(origin, rules);
      }
      return isPathAllowed(await rules, pathAndQuery(pageUrl));
    };

    if (!(await allowed(url))) {
      return {
        status: 'disallowed',
        url,
        httpStatus: null,
        pages: [{ kind: 'home', url, status: null, html: '', error: 'robots' }],
      };
    }

    let home = await this.getPage('home', url);
    // `<meta http-equiv="refresh" content="0; url=/en/">` landing pages: follow once.
    const refresh =
      home.siteStatus === 'thin'
        ? metaRefreshUrl(home.page.html, home.page.url)
        : undefined;
    if (
      refresh &&
      isSameSite(refresh, home.page.url) &&
      (await allowed(refresh))
    ) {
      home = await this.getPage('home', refresh);
    }
    const result: SiteFetchResult = {
      status: home.siteStatus,
      url: home.page.url,
      httpStatus: home.page.status,
      pages: [home.page],
    };
    if (result.status !== 'ok' && result.status !== 'thin') return result;

    const extras = pickExtraPages(
      extractLinks(home.page.html, home.page.url),
      home.page.url,
    );
    for (const extra of extras) {
      if (!(await allowed(extra.url))) continue;
      const { page } = await this.getPage(extra.kind, extra.url);
      result.pages.push(page);
    }
    return result;
  }

  private async getPage(
    kind: PageKind,
    url: string,
  ): Promise<{ page: FetchedPage; siteStatus: SiteFetchStatus }> {
    let response: HttpGetResponse;
    try {
      response = await this.http.get(url, {
        timeoutMs: PAGE_TIMEOUT_MS,
        maxBytes: PAGE_MAX_BYTES,
      });
    } catch (error) {
      const reason = error instanceof HttpGetError ? error.reason : 'other';
      return {
        page: { kind, url, status: null, html: '', error: reason },
        siteStatus: 'unreachable',
      };
    }

    const page: FetchedPage = {
      kind,
      url: response.url || url,
      status: response.status,
      html: '',
    };
    if (isBotWall(response)) {
      return { page: { ...page, error: 'bot_wall' }, siteStatus: 'blocked' };
    }
    if ([401, 403, 429].includes(response.status)) {
      return {
        page: { ...page, error: `http_${response.status}` },
        siteStatus: 'blocked',
      };
    }
    if (response.status < 200 || response.status >= 300) {
      // 5xx and any other non-2xx home page (404, 410, unfollowed 3xx): nothing to read.
      return {
        page: { ...page, error: `http_${response.status}` },
        siteStatus: 'unreachable',
      };
    }
    if (!isHtml(response)) {
      return { page: { ...page, error: 'not_html' }, siteStatus: 'thin' };
    }

    page.html = response.body;
    const textLength = extractVisibleText(response.body).length;
    return { page, siteStatus: textLength < THIN_TEXT_CHARS ? 'thin' : 'ok' };
  }

  /** Rules for our bot; any failure to read robots.txt means "allowed". */
  private async loadRobots(origin: string): Promise<RobotsRule[]> {
    try {
      const res = await this.http.get(`${origin}/robots.txt`, {
        timeoutMs: ROBOTS_TIMEOUT_MS,
        maxBytes: ROBOTS_MAX_BYTES,
      });
      if (res.status < 200 || res.status >= 300) return [];
      if (/<html[\s>]/i.test(res.body.slice(0, 2000))) return []; // robots.txt answered with a page
      return parseRobots(res.body, BOT_NAME);
    } catch {
      return [];
    }
  }
}

/** One contact and one booking page, same site, not the home page itself. */
export function pickExtraPages(
  links: PageLink[],
  homeUrl: string,
): { kind: Exclude<PageKind, 'home'>; url: string }[] {
  const home = normalizeForCompare(homeUrl);
  const picked: { kind: Exclude<PageKind, 'home'>; url: string }[] = [];
  const used = new Set<string>([home]);

  for (const target of EXTRA_PAGES) {
    const candidates = links.filter((link) => {
      const key = normalizeForCompare(link.url);
      if (used.has(key) || !isSameSite(link.url, homeUrl)) return false;
      const path = new URL(link.url).pathname;
      if (NON_HTML_PATH.test(path)) return false;
      return target.path.test(path) || target.text.test(link.text);
    });
    // Prefer a match on the path (a real page) over a match on the text only.
    const best =
      candidates.find((link) => target.path.test(new URL(link.url).pathname)) ??
      candidates[0];
    if (best) {
      picked.push({ kind: target.kind, url: best.url });
      used.add(normalizeForCompare(best.url));
    }
  }
  return picked;
}

function metaRefreshUrl(html: string, pageUrl: string): string | undefined {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = parseAttributes(m[0]);
    if (attrs['http-equiv']?.toLowerCase() !== 'refresh') continue;
    const target = /url\s*=\s*['"]?([^'";]+)/i
      .exec(attrs.content ?? '')?.[1]
      ?.trim();
    if (!target) return undefined;
    try {
      const url = new URL(target, pageUrl).toString();
      return normalizeForCompare(url) === normalizeForCompare(pageUrl)
        ? undefined
        : url;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function normalizeForCompare(url: string): string {
  const u = new URL(url);
  return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${u.search}`;
}
