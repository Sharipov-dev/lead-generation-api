import {
  lookup as dnsLookup,
  type LookupAddress,
  type LookupOptions,
} from 'node:dns';
import { isIP } from 'node:net';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Agent, fetch, type Response } from 'undici';
import { USER_AGENT } from '../site-analysis.constants.js';
import { isPublicAddress } from './public-address.js';

export interface HttpGetOptions {
  timeoutMs: number;
  maxBytes: number;
}

export interface HttpGetResponse {
  /** HTTP status of the last response after redirects. */
  status: number;
  /** Final URL after redirects. */
  url: string;
  /** Lower-cased header names. */
  headers: Record<string, string>;
  /** Decoded body, at most `maxBytes` bytes of it. */
  body: string;
}

/** `non_public`: the URL points at a private or local address, which we never fetch. */
export type HttpGetErrorReason =
  'timeout' | 'dns' | 'tls' | 'connection' | 'non_public' | 'other';

/** Network-level failure: no HTTP response at all. */
export class HttpGetError extends Error {
  constructor(
    readonly reason: HttpGetErrorReason,
    message: string,
  ) {
    super(message);
    this.name = 'HttpGetError';
  }
}

const MAX_REDIRECTS = 5;

/**
 * The only place that touches the network. Follows redirects; throws
 * {@link HttpGetError} when there is no HTTP response (DNS, TLS, timeout…).
 *
 * Never connects to a non-public address (see `public-address.ts`), on the
 * first request or after a redirect. Host names are checked inside the
 * connection's own DNS lookup, so the address that was checked is the address
 * that is connected to.
 */
@Injectable()
export class HttpGetter implements OnModuleDestroy {
  private readonly agent = new Agent({
    connect: {
      lookup: (hostname, options, callback) =>
        this.lookup(hostname, options, callback),
    },
  });

  async get(url: string, options: HttpGetOptions): Promise<HttpGetResponse> {
    const signal = AbortSignal.timeout(options.timeoutMs);
    try {
      let current = new URL(url);
      for (let redirects = 0; ; redirects++) {
        this.assertAllowed(current);
        const res = await fetch(current, {
          redirect: 'manual',
          dispatcher: this.agent,
          signal,
          headers: {
            'user-agent': USER_AGENT,
            accept:
              'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
            'accept-language': 'en-CA,en;q=0.9,fr;q=0.6',
          },
        });

        const location = res.headers.get('location');
        if (res.status >= 300 && res.status < 400 && location) {
          await res.body?.cancel().catch(() => undefined);
          if (redirects >= MAX_REDIRECTS)
            throw new HttpGetError('other', 'Too many redirects');
          current = new URL(location, current);
          continue;
        }

        const headers: Record<string, string> = {};
        res.headers.forEach((value, key) => {
          headers[key.toLowerCase()] = value;
        });
        const bytes = await readCapped(res, options.maxBytes);
        current.hash = '';
        return {
          status: res.status,
          url: current.toString(),
          headers,
          body: decode(bytes, headers['content-type']),
        };
      }
    } catch (error) {
      throw toHttpGetError(error);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.agent.close();
  }

  /** Overridden in tests, which talk to a server on localhost. */
  protected allowsAddress(address: string): boolean {
    return isPublicAddress(address);
  }

  /** A URL with a literal IP gets no DNS lookup, so it is checked here. */
  private assertAllowed(url: URL): void {
    if (url.protocol !== 'http:' && url.protocol !== 'https:')
      throw new HttpGetError('non_public', `Refused ${url.protocol} URL`);
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (isIP(host) !== 0 && !this.allowsAddress(host))
      throw new HttpGetError(
        'non_public',
        `Refused non-public address ${host}`,
      );
  }

  /** DNS lookup for the connection: fails when the name resolves to any non-public address. */
  private lookup(
    hostname: string,
    options: LookupOptions,
    callback: (
      error: NodeJS.ErrnoException | null,
      address: string | LookupAddress[],
      family?: number,
    ) => void,
  ): void {
    dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, []);
      const refused = addresses.find((a) => !this.allowsAddress(a.address));
      if (refused || addresses.length === 0) {
        const reason = refused
          ? `resolves to non-public address ${refused.address}`
          : 'has no address';
        return callback(
          Object.assign(new Error(`Refused ${hostname}: ${reason}`), {
            code: NON_PUBLIC_CODE,
          }),
          [],
        );
      }
      if (options.all) callback(null, addresses);
      else callback(null, addresses[0].address, addresses[0].family);
    });
  }
}

async function readCapped(
  res: Response,
  maxBytes: number,
): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    const room = maxBytes - total;
    const chunk = value.byteLength > room ? value.subarray(0, room) : value;
    chunks.push(chunk);
    total += chunk.byteLength;
  }
  if (total >= maxBytes) await reader.cancel().catch(() => undefined);

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function decode(bytes: Uint8Array, contentType: string | undefined): string {
  const charset = /charset=["']?([\w-]+)/i.exec(contentType ?? '')?.[1];
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

const NON_PUBLIC_CODE = 'ENONPUBLIC';
const DNS_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'EAI_NODATA',
  'EAI_NONAME',
]);
const CONNECTION_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  'UND_ERR_SOCKET',
  'UND_ERR_CLOSED',
]);

/** Maps a fetch/undici error to a short reason (stored per page for debugging). */
export function toHttpGetError(error: unknown): HttpGetError {
  if (error instanceof HttpGetError) return error;
  const err = error as { name?: string; message?: string; cause?: unknown };
  const cause = (err.cause ?? {}) as { code?: string; message?: string };
  const message = cause.message ?? err.message ?? String(error);
  const code = cause.code ?? '';

  if (
    err.name === 'TimeoutError' ||
    err.name === 'AbortError' ||
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    code === 'UND_ERR_HEADERS_TIMEOUT' ||
    code === 'UND_ERR_BODY_TIMEOUT'
  ) {
    return new HttpGetError('timeout', message);
  }
  if (code === NON_PUBLIC_CODE) return new HttpGetError('non_public', message);
  if (DNS_CODES.has(code)) return new HttpGetError('dns', message);
  if (
    code.startsWith('ERR_TLS') ||
    code.startsWith('ERR_SSL') ||
    /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ssl|tls/i.test(code + message)
  ) {
    return new HttpGetError('tls', message);
  }
  if (CONNECTION_CODES.has(code))
    return new HttpGetError('connection', message);
  return new HttpGetError('other', message);
}
