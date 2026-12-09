import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { USER_AGENT } from '../../site-analysis.constants.js';
import { HttpGetError, HttpGetter, toHttpGetError } from '../http-getter.js';

describe('toHttpGetError', () => {
  it.each([
    [{ name: 'TimeoutError', message: 'aborted' }, 'timeout'],
    [{ message: 'fetch failed', cause: { code: 'ENOTFOUND' } }, 'dns'],
    [{ message: 'fetch failed', cause: { code: 'CERT_HAS_EXPIRED' } }, 'tls'],
    [
      { message: 'fetch failed', cause: { code: 'ECONNREFUSED' } },
      'connection',
    ],
    [new Error('weird'), 'other'],
  ])('%j → %s', (error, reason) => {
    expect(toHttpGetError(error).reason).toBe(reason);
  });
});

/** Local server only (no internet): redirects, byte cap, timeouts, UA. */
describe('HttpGetter', () => {
  let server: Server;
  let base: string;
  let lastUserAgent: string | undefined;

  beforeAll(async () => {
    server = createServer((req, res) => {
      lastUserAgent = req.headers['user-agent'];
      if (req.url === '/old') {
        res.writeHead(301, { location: '/new' }).end();
      } else if (req.url === '/to-metadata') {
        res
          .writeHead(302, {
            location: 'http://169.254.169.254/latest/meta-data/',
          })
          .end();
      } else if (req.url === '/to-private') {
        res.writeHead(302, { location: 'http://10.0.0.5/admin' }).end();
      } else if (req.url === '/loop') {
        res.writeHead(302, { location: '/loop' }).end();
      } else if (req.url === '/new') {
        res
          .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
          .end('<p>new</p>');
      } else if (req.url === '/big') {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end('x'.repeat(100_000));
      } else if (req.url === '/latin1') {
        res.writeHead(200, { 'content-type': 'text/html; charset=iso-8859-1' });
        res.end(Buffer.from([0x63, 0x61, 0x66, 0xe9])); // "café"
      } else if (req.url === '/slow') {
        setTimeout(() => res.end('late'), 500);
      } else {
        res.writeHead(404).end();
      }
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  /** The test server is on localhost, which the real getter refuses. */
  class LocalGetter extends HttpGetter {
    protected override allowsAddress(address: string): boolean {
      return address === '127.0.0.1' || super.allowsAddress(address);
    }
  }
  const http = new LocalGetter();
  const options = { timeoutMs: 2_000, maxBytes: 10_000 };

  afterAll(() => http.onModuleDestroy());

  it('follows redirects, reports the final URL and sends our User-Agent', async () => {
    const res = await http.get(`${base}/old`, options);
    expect(res).toMatchObject({
      status: 200,
      url: `${base}/new`,
      body: '<p>new</p>',
    });
    expect(res.headers['content-type']).toContain('text/html');
    expect(lastUserAgent).toBe(USER_AGENT);
  });

  it('caps the body at maxBytes', async () => {
    const res = await http.get(`${base}/big`, options);
    expect(res.body).toHaveLength(10_000);
  });

  it('decodes the declared charset', async () => {
    expect((await http.get(`${base}/latin1`, options)).body).toBe('café');
  });

  it('times out with reason "timeout"', async () => {
    const error = await http
      .get(`${base}/slow`, { ...options, timeoutMs: 50 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpGetError);
    expect((error as HttpGetError).reason).toBe('timeout');
  });

  it('stops after too many redirects', async () => {
    const error = await http
      .get(`${base}/loop`, options)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpGetError);
    expect((error as HttpGetError).message).toBe('Too many redirects');
  });

  describe('non-public addresses', () => {
    const reasonOf = async (getter: HttpGetter, url: string) => {
      const error = await getter.get(url, options).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(HttpGetError);
      return (error as HttpGetError).reason;
    };

    it('refuses a literal private or local address', async () => {
      const real = new HttpGetter();
      expect(await reasonOf(real, `${base}/new`)).toBe('non_public');
      expect(
        await reasonOf(real, 'http://169.254.169.254/latest/meta-data/'),
      ).toBe('non_public');
      expect(await reasonOf(real, 'http://[::1]/')).toBe('non_public');
      await real.onModuleDestroy();
    });

    it('refuses a host name that resolves to a local address', async () => {
      const real = new HttpGetter();
      expect(
        await reasonOf(real, `http://localhost:${new URL(base).port}/new`),
      ).toBe('non_public');
      await real.onModuleDestroy();
    });

    it('refuses a redirect to a private address', async () => {
      expect(await reasonOf(http, `${base}/to-metadata`)).toBe('non_public');
      expect(await reasonOf(http, `${base}/to-private`)).toBe('non_public');
    });

    it('refuses other schemes', async () => {
      expect(await reasonOf(http, 'file:///etc/passwd')).toBe('non_public');
    });
  });
});
