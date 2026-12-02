import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ServiceTokenGuard } from '../modules/auth/guards/service-token.guard.js';

/**
 * Checks this service against the main API's client in the same repo
 * (src/modules/scoring). Skipped when the service is built on its own
 * (e.g. in Docker), where the main API isn't there.
 */
const ROOT = join(import.meta.dirname, '../../../..');
const MAIN_CLIENT = join(ROOT, 'src/modules/scoring');
const inMonorepo = existsSync(MAIN_CLIENT);

describe.runIf(inMonorepo)('compatibility with the main API client', () => {
  it('uses a byte-identical copy of the contract', () => {
    const ours = readFileSync(
      join(import.meta.dirname, '../modules/scoring/dto/scoring.contract.ts'),
      'utf8',
    );
    const theirs = readFileSync(
      join(MAIN_CLIENT, 'dto/scoring.contract.ts'),
      'utf8',
    );
    expect(theirs).toBe(ours);
  });

  it('accepts a token signed by the main API', async () => {
    const secret = 'compat-test-secret-compat-test-secret-0';
    // a variable path keeps the main API's file out of this project's tsc
    const signerPath = join(MAIN_CLIENT, 'services/service-token.ts');
    const { signServiceToken } = (await import(signerPath)) as {
      signServiceToken: (secret: string) => string;
    };

    const guard = new ServiceTokenGuard(
      { getAllAndOverride: () => false } as unknown as Reflector,
      new JwtService({ secret }),
    );
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({
          headers: { authorization: `Bearer ${signServiceToken(secret)}` },
        }),
      }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });
});
