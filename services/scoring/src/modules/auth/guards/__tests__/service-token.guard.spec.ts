import { createHmac } from 'node:crypto';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { lifetimeProblem, ServiceTokenGuard } from '../service-token.guard.js';

const SECRET = 'unit-test-secret-unit-test-secret-0123456789';
const now = () => Math.floor(Date.now() / 1000);

function makeCtx(headers: Record<string, string> = {}) {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

function makeGuard(isPublic = false) {
  const reflector = {
    getAllAndOverride: vi.fn(() => isPublic),
  } as unknown as Reflector;
  const jwt = new JwtService({ secret: SECRET });
  return { guard: new ServiceTokenGuard(reflector, jwt), jwt };
}

const b64url = (v: object | string) =>
  Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString(
    'base64url',
  );

/** Hand-made HS256 JWT (full control over every claim). */
function sign(
  claims: Record<string, unknown>,
  opts: { secret?: string; alg?: string } = {},
): string {
  const t = now();
  const payload = {
    iss: 'lead-api',
    aud: 'lead-scoring',
    iat: t,
    exp: t + 60,
    ...claims,
  };
  for (const k of Object.keys(payload))
    if (payload[k as keyof typeof payload] === undefined)
      delete payload[k as keyof typeof payload];
  const input = `${b64url({ alg: opts.alg ?? 'HS256', typ: 'JWT' })}.${b64url(payload)}`;
  if (opts.alg === 'none') return `${input}.`;
  const algo = opts.alg === 'HS512' ? 'sha512' : 'sha256';
  const sig = createHmac(algo, opts.secret ?? SECRET)
    .update(input)
    .digest('base64url');
  return `${input}.${sig}`;
}

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

describe('ServiceTokenGuard', () => {
  it('lets @Public() routes through without a token', async () => {
    const { guard } = makeGuard(true);
    await expect(guard.canActivate(makeCtx())).resolves.toBe(true);
  });

  it('accepts a valid token', async () => {
    const { guard } = makeGuard();
    await expect(guard.canActivate(makeCtx(bearer(sign({}))))).resolves.toBe(
      true,
    );
  });

  it('accepts a token signed by @nestjs/jwt with the same claims', async () => {
    const { guard, jwt } = makeGuard();
    const token = await jwt.signAsync(
      {},
      { issuer: 'lead-api', audience: 'lead-scoring', expiresIn: 60 },
    );
    await expect(guard.canActivate(makeCtx(bearer(token)))).resolves.toBe(true);
  });

  it('accepts a token that expired within the clock tolerance', async () => {
    const { guard } = makeGuard();
    const token = sign({ iat: now() - 62, exp: now() - 2 });
    await expect(guard.canActivate(makeCtx(bearer(token)))).resolves.toBe(true);
  });

  const rejected: [string, Record<string, string>][] = [
    ['no Authorization header', {}],
    ['a non-Bearer scheme', { authorization: `Basic ${sign({})}` }],
    ['a malformed token', bearer('not-a-jwt')],
    ['an expired token', bearer(sign({ iat: now() - 120, exp: now() - 60 }))],
    ['a wrong audience', bearer(sign({ aud: 'someone-else' }))],
    ['a wrong issuer', bearer(sign({ iss: 'attacker' }))],
    ['no issuer', bearer(sign({ iss: undefined }))],
    ['a bad signature', bearer(sign({}, { secret: 'x'.repeat(40) }))],
    ['alg none', bearer(sign({}, { alg: 'none' }))],
    ['another algorithm (HS512)', bearer(sign({}, { alg: 'HS512' }))],
    ['no exp', bearer(sign({ exp: undefined }))],
    ['no iat', bearer(sign({ iat: undefined }))],
    ['exp more than 5 minutes after iat', bearer(sign({ exp: now() + 301 }))],
    ['iat in the future', bearer(sign({ iat: now() + 120, exp: now() + 180 }))],
  ];

  it.each(rejected)('rejects %s with 401', async (_, headers) => {
    const { guard } = makeGuard();
    await expect(guard.canActivate(makeCtx(headers))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('answers the same opaque message for every invalid token', async () => {
    const { guard } = makeGuard();
    const err = await guard
      .canActivate(makeCtx(bearer(sign({ aud: 'x' }))))
      .catch((e: unknown) => e);
    expect((err as UnauthorizedException).message).toBe(
      'Invalid service token',
    );
  });
});

describe('lifetimeProblem', () => {
  it('allows exactly 5 minutes', () => {
    expect(lifetimeProblem({ iat: 1000, exp: 1300 }, 1000)).toBeNull();
  });

  it('rejects 5 minutes and 1 second', () => {
    expect(lifetimeProblem({ iat: 1000, exp: 1301 }, 1000)).toMatch(/exceeds/);
  });
});
