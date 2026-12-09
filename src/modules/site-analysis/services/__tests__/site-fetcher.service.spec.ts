import {
  HttpGetError,
  type HttpGetResponse,
  type HttpGetter,
} from '../http-getter.js';
import {
  SiteFetcher,
  isBotWall,
  pickExtraPages,
} from '../site-fetcher.service.js';
import {
  CLOUDFLARE_CHALLENGE,
  WIX_THIN_HOME,
  richPage,
} from './fixtures/pages.fixture.js';

type Route = Partial<HttpGetResponse> | Error;

/** Answers from a URL → response table; unknown URLs are 404. */
function fakeHttp(routes: Record<string, Route>) {
  const get = vi.fn(async (url: string): Promise<HttpGetResponse> => {
    const route = routes[url];
    if (route instanceof Error) throw route;
    return {
      status: 200,
      url,
      headers: { 'content-type': 'text/html; charset=utf-8' },
      body: '',
      ...(route ?? { status: 404 }),
    };
  });
  const http = { get } as unknown as HttpGetter;
  return { http, get, fetcher: new SiteFetcher(http) };
}

const ROBOTS = 'https://acme.com/robots.txt';

describe('SiteFetcher', () => {
  it('ok: home page plus same-site contact and booking pages', async () => {
    const home = richPage(`
      <a href="/contact-us/">Contact</a>
      <a href="/book-appointment">Book now</a>
      <a href="https://acme.janeapp.com/">Book online</a>
      <a href="https://facebook.com/acme">fb</a>`);
    const { fetcher, get } = fakeHttp({
      [ROBOTS]: { body: 'User-agent: *\nDisallow: /wp-admin/' },
      'https://acme.com/': { body: home },
      'https://acme.com/contact-us/': { body: '<p>Contact</p>' },
      'https://acme.com/book-appointment': { body: '<p>Book</p>' },
    });

    const result = await fetcher.fetchSite('https://acme.com/');

    expect(result).toMatchObject({
      status: 'ok',
      url: 'https://acme.com/',
      httpStatus: 200,
    });
    expect(result.pages.map((p) => [p.kind, p.url, p.status])).toEqual([
      ['home', 'https://acme.com/', 200],
      ['contact', 'https://acme.com/contact-us/', 200],
      ['booking', 'https://acme.com/book-appointment', 200],
    ]);
    // robots.txt fetched once for the origin
    expect(get.mock.calls.filter(([url]) => url === ROBOTS)).toHaveLength(1);
  });

  it('records the final URL after redirects and resolves links against it', async () => {
    const { fetcher } = fakeHttp({
      'http://acme.com/': {
        url: 'https://www.acme.com/en/',
        body: richPage('<a href="contact">Contact</a>'),
      },
      'https://www.acme.com/en/contact': { body: '<p>hi</p>' },
    });

    const result = await fetcher.fetchSite('http://acme.com/');

    expect(result.status).toBe('ok');
    expect(result.url).toBe('https://www.acme.com/en/');
    expect(result.pages[1]).toMatchObject({
      kind: 'contact',
      url: 'https://www.acme.com/en/contact',
      status: 200,
    });
  });

  it('thin: too little text without JavaScript', async () => {
    const { fetcher } = fakeHttp({
      'https://acme.com/': { body: WIX_THIN_HOME },
    });
    const result = await fetcher.fetchSite('https://acme.com/');
    expect(result.status).toBe('thin');
    expect(result.pages[0].html).toBe(WIX_THIN_HOME);
  });

  it('follows a same-site meta refresh from a thin landing page', async () => {
    const { fetcher } = fakeHttp({
      'https://acme.com/': {
        body: '<meta http-equiv="refresh" content="0; url=/en/">',
      },
      'https://acme.com/en/': { body: richPage() },
    });
    const result = await fetcher.fetchSite('https://acme.com/');
    expect(result).toMatchObject({ status: 'ok', url: 'https://acme.com/en/' });
  });

  it('disallowed: robots.txt blocks the home page, nothing else is fetched', async () => {
    const { fetcher, get } = fakeHttp({
      [ROBOTS]: { body: 'User-agent: LeadScoutBot\nDisallow: /' },
      'https://acme.com/': { body: richPage() },
    });
    const result = await fetcher.fetchSite('https://acme.com/');
    expect(result).toMatchObject({ status: 'disallowed', httpStatus: null });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('skips extra pages disallowed by robots.txt', async () => {
    const { fetcher, get } = fakeHttp({
      [ROBOTS]: { body: 'User-agent: *\nDisallow: /contact' },
      'https://acme.com/': { body: richPage('<a href="/contact">Contact</a>') },
    });
    const result = await fetcher.fetchSite('https://acme.com/');
    expect(result.status).toBe('ok');
    expect(result.pages).toHaveLength(1);
    expect(get).not.toHaveBeenCalledWith(
      'https://acme.com/contact',
      expect.anything(),
    );
  });

  it('a robots.txt that fails or answers 5xx allows everything', async () => {
    const { fetcher } = fakeHttp({
      [ROBOTS]: new HttpGetError('timeout', 'slow'),
      'https://acme.com/': { body: richPage() },
    });
    expect((await fetcher.fetchSite('https://acme.com/')).status).toBe('ok');

    const second = fakeHttp({
      [ROBOTS]: { status: 503, body: 'User-agent: *\nDisallow: /' },
      'https://acme.com/': { body: richPage() },
    });
    expect((await second.fetcher.fetchSite('https://acme.com/')).status).toBe(
      'ok',
    );
  });

  it.each([
    ['timeout', new HttpGetError('timeout', 'aborted')],
    ['dns', new HttpGetError('dns', 'ENOTFOUND')],
    ['tls', new HttpGetError('tls', 'CERT_HAS_EXPIRED')],
    ['other', new Error('boom')],
  ])('unreachable: network error %s', async (reason, error) => {
    const { fetcher } = fakeHttp({ 'https://acme.com/': error });
    const result = await fetcher.fetchSite('https://acme.com/');
    expect(result).toMatchObject({ status: 'unreachable', httpStatus: null });
    expect(result.pages[0].error).toBe(reason);
  });

  it.each([500, 502, 503, 404])('unreachable: HTTP %d', async (status) => {
    const { fetcher } = fakeHttp({
      'https://acme.com/': { status, body: richPage() },
    });
    const result = await fetcher.fetchSite('https://acme.com/');
    expect(result).toMatchObject({ status: 'unreachable', httpStatus: status });
    expect(result.pages).toHaveLength(1);
  });

  it.each([401, 403, 429])('blocked: HTTP %d', async (status) => {
    const { fetcher } = fakeHttp({ 'https://acme.com/': { status } });
    expect(await fetcher.fetchSite('https://acme.com/')).toMatchObject({
      status: 'blocked',
      httpStatus: status,
    });
  });

  it('blocked: Cloudflare challenge, even with a 503 or 200', async () => {
    for (const status of [503, 200]) {
      const { fetcher } = fakeHttp({
        'https://acme.com/': { status, body: CLOUDFLARE_CHALLENGE },
      });
      const result = await fetcher.fetchSite('https://acme.com/');
      expect(result.status).toBe('blocked');
      expect(result.pages[0].error).toBe('bot_wall');
    }
  });

  it('extra page failures do not change the site status', async () => {
    const { fetcher } = fakeHttp({
      'https://acme.com/': { body: richPage('<a href="/contact">Contact</a>') },
      'https://acme.com/contact': new HttpGetError('timeout', 'slow'),
    });
    const result = await fetcher.fetchSite('https://acme.com/');
    expect(result.status).toBe('ok');
    expect(result.pages[1]).toMatchObject({
      kind: 'contact',
      status: null,
      error: 'timeout',
    });
  });
});

describe('isBotWall', () => {
  it('detects the cf-mitigated header', () => {
    expect(
      isBotWall({
        status: 403,
        url: 'x',
        headers: { 'cf-mitigated': 'challenge' },
        body: '',
      }),
    ).toBe(true);
    expect(
      isBotWall({ status: 200, url: 'x', headers: {}, body: richPage() }),
    ).toBe(false);
  });
});

describe('pickExtraPages', () => {
  it('one contact and one booking page, same site, path matches preferred', () => {
    const picked = pickExtraPages(
      [
        { url: 'https://acme.com/', text: 'Home' },
        { url: 'https://acme.com/#contact', text: 'Contact' },
        { url: 'https://acme.com/get-in-touch', text: 'Get in touch' },
        { url: 'https://acme.com/contact/', text: 'Reach us' },
        { url: 'https://acme.janeapp.com/', text: 'Book online' },
        { url: 'https://acme.com/forms/new-patient.pdf', text: 'Book' },
        { url: 'https://acme.com/request-appointment', text: 'Appointments' },
      ],
      'https://acme.com/',
    );
    expect(picked).toEqual([
      { kind: 'contact', url: 'https://acme.com/contact/' },
      { kind: 'booking', url: 'https://acme.com/request-appointment' },
    ]);
  });
});
