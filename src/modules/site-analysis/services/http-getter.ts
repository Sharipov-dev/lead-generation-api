import { Injectable } from '@nestjs/common';
import { USER_AGENT } from '../site-analysis.constants.js';

/** DI token of the {@link HttpGetter} used by `SiteFetcher`. */
export const HTTP_GETTER = Symbol('HTTP_GETTER');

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

export type HttpGetErrorReason =
  'timeout' | 'dns' | 'tls' | 'connection' | 'other';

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

/**
 * The only place that touches the network. Follows redirects; throws
 * {@link HttpGetError} when there is no HTTP response (DNS, TLS, timeout…).
 * Swapped for a fake in tests.
 */
export interface HttpGetter {
  get(url: string, options: HttpGetOptions): Promise<HttpGetResponse>;
}

@Injectable()
export class FetchHttpGetter implements HttpGetter {
  async get(url: string, options: HttpGetOptions): Promise<HttpGetResponse> {
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(options.timeoutMs),
        headers: {
          'user-agent': USER_AGENT,
          accept:
            'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
          'accept-language': 'en-CA,en;q=0.9,fr;q=0.6',
        },
      });
      const headers: Record<string, string> = {};
      res.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      const bytes = await readCapped(res, options.maxBytes);
      return {
        status: res.status,
        url: res.url || url,
        headers,
        body: decode(bytes, headers['content-type']),
      };
    } catch (error) {
      throw toHttpGetError(error);
    }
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
  const cause = (err.cause ?? {}) as {
    code?: string;
    message?: string;
    name?: string;
  };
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
