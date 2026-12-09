import type { SiteAnalysis } from '../../../../generated/prisma/client.js';
import type { SiteAnalysisRepository } from '../../repositories/site-analysis.repository.js';
import { SITE_ANALYSIS_TTL_MS } from '../../site-analysis.constants.js';
import { SiteAnalysisService, toRow } from '../site-analysis.service.js';
import type { SiteFetcher, SiteFetchResult } from '../site-fetcher.service.js';
import { WORDPRESS_HOME } from './fixtures/pages.fixture.js';

const DAY = 24 * 60 * 60 * 1000;

function row(domain: string, ageMs: number): SiteAnalysis {
  return {
    domain,
    url: `https://${domain}/`,
    status: 'ok',
    analyzedAt: new Date(Date.now() - ageMs),
  } as SiteAnalysis;
}

const okFetch = (url: string): SiteFetchResult => ({
  status: 'ok',
  url,
  httpStatus: 200,
  pages: [{ kind: 'home', url, status: 200, html: WORDPRESS_HOME }],
});

describe('SiteAnalysisService', () => {
  const repository = { findByDomains: vi.fn(), upsert: vi.fn() };
  const fetcher = { fetchSite: vi.fn() };
  const service = new SiteAnalysisService(
    repository as unknown as SiteAnalysisRepository,
    fetcher as unknown as SiteFetcher,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    repository.upsert.mockImplementation(async (data) => data as SiteAnalysis);
    fetcher.fetchSite.mockImplementation(async (url: string) => okFetch(url));
  });

  describe('analyzeMany', () => {
    it('one fetch per stale domain; fresh rows come from the cache; non-sites skipped', async () => {
      const fresh = row('fresh.com', 29 * DAY);
      repository.findByDomains.mockResolvedValue([
        fresh,
        row('stale.com', SITE_ANALYSIS_TTL_MS + 1000),
      ]);

      const result = await service.analyzeMany([
        'https://fresh.com',
        'https://stale.com',
        'http://www.stale.com/contact',
        'new.ca',
        'https://instagram.com/acme',
      ]);

      expect(repository.findByDomains).toHaveBeenCalledWith([
        'fresh.com',
        'stale.com',
        'new.ca',
      ]);
      expect(fetcher.fetchSite.mock.calls.map(([url]) => url)).toEqual([
        'https://stale.com/',
        'https://new.ca/',
      ]);
      expect([...result.keys()].sort()).toEqual([
        'fresh.com',
        'new.ca',
        'stale.com',
      ]);
      expect(result.get('fresh.com')).toBe(fresh);
      expect(repository.upsert).toHaveBeenCalledTimes(2);
      expect(result.get('stale.com')).toMatchObject({
        domain: 'stale.com',
        status: 'ok',
        platform: 'wordpress',
      });
    });

    it('never runs more fetches at once than the concurrency limit', async () => {
      repository.findByDomains.mockResolvedValue([]);
      let inFlight = 0;
      let peak = 0;
      fetcher.fetchSite.mockImplementation(async (url: string) => {
        inFlight++;
        peak = Math.max(peak, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight--;
        return okFetch(url);
      });

      const sites = Array.from(
        { length: 10 },
        (_, i) => `https://site${i}.com`,
      );
      const result = await service.analyzeMany(sites, 3);

      expect(result.size).toBe(10);
      expect(peak).toBe(3);
    });

    it('one failing site does not fail the batch', async () => {
      repository.findByDomains.mockResolvedValue([]);
      fetcher.fetchSite.mockImplementation(async (url: string) => {
        if (url.includes('bad')) throw new Error('db down');
        return okFetch(url);
      });

      const result = await service.analyzeMany([
        'https://bad.com',
        'https://good.com',
      ]);
      expect([...result.keys()]).toEqual(['good.com']);
    });
  });
});

describe('toRow', () => {
  const now = new Date('2026-12-02T00:00:00Z');

  it('stores signals for readable sites and every column', () => {
    const data = toRow(
      'smiledental.ca',
      okFetch('https://smiledental.ca/'),
      now,
    );
    expect(data).toMatchObject({
      domain: 'smiledental.ca',
      status: 'ok',
      httpStatus: 200,
      pages: [{ kind: 'home', url: 'https://smiledental.ca/', status: 200 }],
      platform: 'wordpress',
      emails: ['info@smiledental.ca'],
      bookingTools: ['jane'],
      mobileReady: true,
      analyzedAt: now,
    });
    expect(data.textTokens).toBeGreaterThan(100);
  });

  it('unreachable / blocked / disallowed sites get empty signals', () => {
    const data = toRow(
      'acme.com',
      {
        status: 'blocked',
        url: 'https://acme.com/',
        httpStatus: 403,
        pages: [
          {
            kind: 'home',
            url: 'https://acme.com/',
            status: 403,
            html: WORDPRESS_HOME,
            error: 'http_403',
          },
        ],
      },
      now,
    );
    expect(data).toMatchObject({
      status: 'blocked',
      pages: [{ kind: 'home', status: 403, error: 'http_403' }],
      platform: null,
      emails: [],
      socials: {},
      mobileReady: null,
      text: null,
      textTokens: null,
    });
  });
});
