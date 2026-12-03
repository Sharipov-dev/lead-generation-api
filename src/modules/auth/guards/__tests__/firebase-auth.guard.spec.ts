import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Auth } from 'firebase-admin/auth';
import type { ResolveAuthUserUseCase } from '../../../users/use-cases/resolve-auth-user.use-case.js';
import { FirebaseAuthGuard } from '../firebase-auth.guard.js';

const OUR_ID = '11111111-1111-4111-8111-111111111111';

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
  const auth = { verifyIdToken: vi.fn(), verifySessionCookie: vi.fn() };
  const resolveUser = {
    execute: vi.fn(async () => ({ id: OUR_ID })),
  };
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
    resolveUser as unknown as ResolveAuthUserUseCase,
    config,
  );
  return { guard, auth, resolveUser };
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

  it('rejects tokens that Firebase fails to verify, without touching the DB', async () => {
    const { guard, auth, resolveUser } = makeGuard();
    auth.verifyIdToken.mockRejectedValue(new Error('auth/id-token-expired'));
    auth.verifySessionCookie.mockRejectedValue(
      new Error('auth/argument-error'),
    );
    const { ctx } = makeCtx({ authorization: 'Bearer bad' });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(resolveUser.execute).not.toHaveBeenCalled();
  });

  it('resolves our user by Firebase UID and puts our id on the request', async () => {
    const { guard, auth, resolveUser } = makeGuard();
    auth.verifyIdToken.mockResolvedValue({
      uid: 'firebase-uid-1',
      email: 'a@b.co',
      email_verified: true,
    });
    const { ctx, req } = makeCtx({ authorization: 'Bearer good' });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(auth.verifyIdToken).toHaveBeenCalledWith('good', false);
    expect(resolveUser.execute).toHaveBeenCalledWith({
      firebaseUid: 'firebase-uid-1',
      email: 'a@b.co',
    });
    expect(req.user).toEqual({
      id: OUR_ID,
      firebaseUid: 'firebase-uid-1',
      email: 'a@b.co',
      emailVerified: true,
    });
  });

  it('handles users without email (phone / anonymous sign-in)', async () => {
    const { guard, auth } = makeGuard();
    auth.verifyIdToken.mockResolvedValue({ uid: 'firebase-uid-2' });
    const { ctx, req } = makeCtx({ authorization: 'Bearer good' });

    await guard.canActivate(ctx);
    expect(req.user).toMatchObject({ email: null, emailVerified: false });
  });

  it('propagates DB errors instead of turning them into 401', async () => {
    const { guard, auth, resolveUser } = makeGuard();
    auth.verifyIdToken.mockResolvedValue({ uid: 'firebase-uid-1' });
    auth.verifySessionCookie.mockRejectedValue(new Error('not reached'));
    resolveUser.execute.mockRejectedValue(new Error('db down'));
    const { ctx } = makeCtx({ authorization: 'Bearer good' });

    await expect(guard.canActivate(ctx)).rejects.toThrow('db down');
  });

  it('checks token revocation when a service account is configured', async () => {
    const { guard, auth } = makeGuard({ serviceAccount: true });
    auth.verifyIdToken.mockResolvedValue({ uid: 'firebase-uid-1' });
    const { ctx } = makeCtx({ authorization: 'Bearer good' });

    await guard.canActivate(ctx);
    expect(auth.verifyIdToken).toHaveBeenCalledWith('good', true);
  });

  describe('session cookie fallback', () => {
    it('does not try the session cookie when the ID token verifies', async () => {
      const { guard, auth } = makeGuard();
      auth.verifyIdToken.mockResolvedValue({ uid: 'firebase-uid-1' });
      const { ctx } = makeCtx({ authorization: 'Bearer good' });

      await guard.canActivate(ctx);
      expect(auth.verifySessionCookie).not.toHaveBeenCalled();
    });

    it('accepts a session cookie when the credential is not an ID token', async () => {
      const { guard, auth, resolveUser } = makeGuard();
      auth.verifyIdToken.mockRejectedValue(new Error('auth/argument-error'));
      auth.verifySessionCookie.mockResolvedValue({
        uid: 'firebase-uid-3',
        email: 'c@d.co',
        email_verified: true,
      });
      const { ctx, req } = makeCtx({ authorization: 'Bearer session-cookie' });

      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(auth.verifySessionCookie).toHaveBeenCalledWith(
        'session-cookie',
        false,
      );
      expect(resolveUser.execute).toHaveBeenCalledWith({
        firebaseUid: 'firebase-uid-3',
        email: 'c@d.co',
      });
      expect(req.user).toEqual({
        id: OUR_ID,
        firebaseUid: 'firebase-uid-3',
        email: 'c@d.co',
        emailVerified: true,
      });
    });

    it('checks session cookie revocation when a service account is configured', async () => {
      const { guard, auth } = makeGuard({ serviceAccount: true });
      auth.verifyIdToken.mockRejectedValue(new Error('auth/argument-error'));
      auth.verifySessionCookie.mockResolvedValue({ uid: 'firebase-uid-3' });
      const { ctx } = makeCtx({ authorization: 'Bearer session-cookie' });

      await guard.canActivate(ctx);
      expect(auth.verifyIdToken).toHaveBeenCalledWith('session-cookie', true);
      expect(auth.verifySessionCookie).toHaveBeenCalledWith(
        'session-cookie',
        true,
      );
    });

    it('rejects a revoked session cookie without touching the DB', async () => {
      const { guard, auth, resolveUser } = makeGuard({ serviceAccount: true });
      auth.verifyIdToken.mockRejectedValue(new Error('auth/argument-error'));
      auth.verifySessionCookie.mockRejectedValue(
        new Error('auth/session-cookie-revoked'),
      );
      const { ctx } = makeCtx({ authorization: 'Bearer revoked-cookie' });

      await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(resolveUser.execute).not.toHaveBeenCalled();
    });
  });
});
