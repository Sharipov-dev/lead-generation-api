import { Injectable, Logger } from '@nestjs/common';
import type { SiteAnalysis } from '../../../generated/prisma/client.js';
import {
  SiteAnalysisRepository,
  type SiteAnalysisData,
} from '../repositories/site-analysis.repository.js';
import {
  DEFAULT_ANALYZE_CONCURRENCY,
  SITE_ANALYSIS_TTL_MS,
} from '../site-analysis.constants.js';
import { mapWithConcurrency } from './promise-pool.js';
import { resolveSiteTarget, type SiteTarget } from './site-domain.js';
import { SiteFetcher, type SiteFetchResult } from './site-fetcher.service.js';
import { extractSiteSignals } from './site-signal-extractor.js';

/**
 * Website analysis with a 30-day cache per domain.
 *
 * Social profiles, link-in-bio pages, Google pages and directories are not
 * the business's own site: they are never fetched nor stored, `analyze`
 * returns null and `analyzeMany` leaves them out of the map. Callers treat
 * that as "no own website".
 */
@Injectable()
export class SiteAnalysisService {
  private readonly logger = new Logger(SiteAnalysisService.name);

  constructor(
    private readonly repository: SiteAnalysisRepository,
    private readonly fetcher: SiteFetcher,
  ) {}

  /**
   * Cache key of a website (`https://www.Foo.com/x` → `foo.com`), or null when
   * it is not analysed (social / directory / invalid). Use it to look results
   * up in the `analyzeMany` map.
   */
  domainOf(website: string): string | null {
    return resolveSiteTarget(website)?.domain ?? null;
  }

  /** Cached row if analysed in the last 30 days, else fetches and stores a new one. */
  async analyze(website: string): Promise<SiteAnalysis | null> {
    const target = resolveSiteTarget(website);
    if (!target) return null;
    const cached = await this.repository.findByDomain(target.domain);
    if (cached && isFresh(cached)) return cached;
    return this.fetchAndStore(target);
  }

  /**
   * `analyze` for many websites: one row per domain, at most `concurrency`
   * sites downloaded at once. Keys are `domainOf(website)`; non-sites and
   * sites whose analysis failed unexpectedly are missing from the map.
   */
  async analyzeMany(
    websites: string[],
    concurrency = DEFAULT_ANALYZE_CONCURRENCY,
  ): Promise<Map<string, SiteAnalysis>> {
    const targets = new Map<string, SiteTarget>();
    for (const website of websites) {
      const target = resolveSiteTarget(website);
      if (target && !targets.has(target.domain))
        targets.set(target.domain, target);
    }

    const result = new Map<string, SiteAnalysis>();
    const cached = await this.repository.findByDomains([...targets.keys()]);
    for (const row of cached) {
      if (isFresh(row)) result.set(row.domain, row);
    }

    const stale = [...targets.values()].filter((t) => !result.has(t.domain));
    await mapWithConcurrency(stale, concurrency, async (target) => {
      try {
        result.set(target.domain, await this.fetchAndStore(target));
      } catch (error) {
        this.logger.warn(
          `Site analysis failed for ${target.domain}: ${String(error)}`,
        );
      }
    });
    return result;
  }

  private async fetchAndStore(target: SiteTarget): Promise<SiteAnalysis> {
    const fetched = await this.fetcher.fetchSite(target.url);
    return this.repository.upsert(toRow(target.domain, fetched));
  }
}

function isFresh(row: SiteAnalysis, now = Date.now()): boolean {
  return now - row.analyzedAt.getTime() < SITE_ANALYSIS_TTL_MS;
}

/** Every column set, so an upsert replaces the previous analysis entirely. */
export function toRow(
  domain: string,
  fetched: SiteFetchResult,
  now = new Date(),
): SiteAnalysisData {
  const readable = fetched.status === 'ok' || fetched.status === 'thin';
  const signals = extractSiteSignals(
    readable ? fetched.pages.filter((p) => p.html) : [],
    now,
  );
  return {
    domain,
    url: fetched.url,
    status: fetched.status,
    httpStatus: fetched.httpStatus,
    pages: fetched.pages.map(({ kind, url, status, error }) =>
      error ? { kind, url, status, error } : { kind, url, status },
    ),
    platform: signals.platform,
    emails: signals.emails,
    socials: signals.socials,
    bookingTools: signals.bookingTools,
    adPixels: signals.adPixels,
    hasVideo: signals.hasVideo,
    mobileReady: signals.mobileReady,
    footerYear: signals.footerYear,
    text: signals.text,
    textTokens: signals.textTokens,
    analyzedAt: now,
  };
}
