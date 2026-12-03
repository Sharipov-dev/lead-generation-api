import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Auth, DecodedIdToken } from 'firebase-admin/auth';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { AppConfig } from '../../../config/configuration.js';
import { ResolveAuthUserUseCase } from '../../users/use-cases/resolve-auth-user.use-case.js';
import { FIREBASE_AUTH } from '../firebase-admin.provider.js';

/**
 * 1. Verifies the bearer credential (Authorization: Bearer <credential>):
 *    a Firebase ID token (browser / mobile clients) or, failing that, a Firebase
 *    session cookie (the Next.js server forwards its `__session` cookie).
 *    Signatures are checked locally against Google's public keys (cached).
 *    When a service account is configured, revocation is checked too
 *    (one request to Firebase per call).
 * 2. Resolves our user by firebase_uid (created on first sign-in) and puts it
 *    on `req.user` — `req.user.id` is our users.id, not the Firebase UID.
 */
@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  private readonly checkRevoked: boolean;

  constructor(
    private readonly reflector: Reflector,
    @Inject(FIREBASE_AUTH) private readonly auth: Auth,
    private readonly resolveUser: ResolveAuthUserUseCase,
    config: ConfigService<AppConfig, true>,
  ) {
    this.checkRevoked = !!config.get('firebase.serviceAccount', {
      infer: true,
    });
  }

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException('Missing bearer token');

    const decoded = await this.verify(token);
    const email = decoded.email ?? null;

    // outside the try/catch on purpose: a DB failure is a 500, not a 401
    const user = await this.resolveUser.execute({
      firebaseUid: decoded.uid,
      email,
    });

    req.user = {
      id: user.id,
      firebaseUid: decoded.uid,
      email,
      emailVerified: decoded.email_verified ?? false,
    };
    return true;
  }

  private async verify(token: string): Promise<DecodedIdToken> {
    try {
      return await this.auth.verifyIdToken(token, this.checkRevoked);
    } catch {
      // not an ID token (or an invalid one): try it as a session cookie
    }
    try {
      return await this.auth.verifySessionCookie(token, this.checkRevoked);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private extractToken(req: Request): string | null {
    const [type, token] = req.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' && token ? token : null;
  }
}
