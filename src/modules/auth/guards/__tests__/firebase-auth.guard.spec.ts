import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Auth } from 'firebase-admin/auth';
import { FirebaseAuthGuard } from '../firebase-auth.guard.js';

function makeCtx(headers: Record<string, string> = {}) {
  const req: { headers: Record<string, string>; user?: unknown } = { headers };
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { ctx, req };
}

function makeGuard(
  opts: { isPublic?: boolean; serviceAccount?: boolean } = {},
) {
  const auth = { verifyIdToken: vi.fn() };
  const reflector = {
    getAllAndOverride: vi.fn(() => opts.isPublic ?? false),
  } as unknown as Reflector;
  const config = {
    get: vi.fn(() =>
      opts.serviceAccount ? { clientEmail: 'x', privateKey: 'y' } : null,
    ),
  } as unknown as ConfigService<any, true>;

  const guard = new FirebaseAuthGuard(
    reflector,
    auth as unknown as Auth,
    config,
  );
  return { guard, auth };
}

describe('FirebaseAuthGuard', () => {
  it('lets @Public() routes through without a token', async () => {
    const { guard, auth } = makeGuard({ isPublic: true });
    const { ctx } = makeCtx();

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(auth.verifyIdToken).not.toHaveBeenCalled();
  });

  it('rejects requests without a bearer token', async () => {
    const { guard } = makeGuard();
    const { ctx } = makeCtx({ authorization: 'Basic abc' });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects tokens that Firebase fails to verify', async () => {
    const { guard, auth } = makeGuard();
    auth.verifyIdToken.mockRejectedValue(new Error('auth/id-token-expired'));
    const { ctx } = makeCtx({ authorization: 'Bearer bad' });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('attaches the Firebase user to the request', async () => {
    const { guard, auth } = makeGuard();
    auth.verifyIdToken.mockResolvedValue({
      uid: 'uid-1',
      email: 'a@b.co',
      email_verified: true,
    });
    const { ctx, req } = makeCtx({ authorization: 'Bearer good' });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(auth.verifyIdToken).toHaveBeenCalledWith('good', false);
    expect(req.user).toEqual({
      id: 'uid-1',
      email: 'a@b.co',
      emailVerified: true,
    });
  });

  it('handles users without email (phone / anonymous sign-in)', async () => {
    const { guard, auth } = makeGuard();
    auth.verifyIdToken.mockResolvedValue({ uid: 'uid-2' });
    const { ctx, req } = makeCtx({ authorization: 'Bearer good' });

    await guard.canActivate(ctx);
    expect(req.user).toEqual({
      id: 'uid-2',
      email: null,
      emailVerified: false,
    });
  });

  it('checks token revocation when a service account is configured', async () => {
    const { guard, auth } = makeGuard({ serviceAccount: true });
    auth.verifyIdToken.mockResolvedValue({ uid: 'uid-1' });
    const { ctx } = makeCtx({ authorization: 'Bearer good' });

    await guard.canActivate(ctx);
    expect(auth.verifyIdToken).toHaveBeenCalledWith('good', true);
  });
});
