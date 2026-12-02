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
  const repository = {
    findByDomain: vi.fn(),
    findByDomains: vi.fn(),
    upsert: vi.fn(),
  };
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

  describe('analyze', () => {
    it('returns a row analysed less than 30 days ago without fetching', async () => {
      const cached = row('acme.com', 29 * DAY);
      repository.findByDomain.mockResolvedValue(cached);

      await expect(service.analyze('https://www.Acme.com/about')).resolves.toBe(
        cached,
      );
      expect(repository.findByDomain).toHaveBeenCalledWith('acme.com');
      expect(fetcher.fetchSite).not.toHaveBeenCalled();
    });

    it('re-fetches a row older than 30 days and upserts it', async () => {
      repository.findByDomain.mockResolvedValue(
        row('acme.com', SITE_ANALYSIS_TTL_MS + 1000),
      );

      const result = await service.analyze('acme.com');

      expect(fetcher.fetchSite).toHaveBeenCalledWith('https://acme.com/');
      expect(repository.upsert).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({
        domain: 'acme.com',
        status: 'ok',
        platform: 'wordpress',
      });
    });

    it('fetches a domain never seen before', async () => {
      repository.findByDomain.mockResolvedValue(null);
      await service.analyze('http://acme.com');
      expect(fetcher.fetchSite).toHaveBeenCalledWith('http://acme.com/');
    });

    it('returns null for social / directory "websites" without touching DB or network', async () => {
      await expect(
        service.analyze('https://facebook.com/acme'),
      ).resolves.toBeNull();
      expect(repository.findByDomain).not.toHaveBeenCalled();
      expect(fetcher.fetchSite).not.toHaveBeenCalled();
    });
  });

  describe('analyzeMany', () => {
    it('one fetch per stale domain; fresh rows come from the cache; non-sites skipped', async () => {
      const fresh = row('fresh.com', DAY);
      repository.findByDomains.mockResolvedValue([
        fresh,
        row('stale.com', 31 * DAY),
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
      expect(service.domainOf('http://www.stale.com/contact')).toBe(
        'stale.com',
      );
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
