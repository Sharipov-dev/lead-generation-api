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
import type { Auth } from 'firebase-admin/auth';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator.js';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { AppConfig } from '../../../config/configuration.js';
import { FIREBASE_AUTH } from '../firebase-admin.provider.js';

/**
 * Проверяет Firebase ID-токен (Authorization: Bearer <idToken>).
 * Подпись проверяется локально по публичным ключам Google (кешируются).
 * Если задан сервисный аккаунт — дополнительно проверяется отзыв токена
 * (это запрос в Firebase на каждый вызов).
 */
@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  private readonly checkRevoked: boolean;

  constructor(
    private readonly reflector: Reflector,
    @Inject(FIREBASE_AUTH) private readonly auth: Auth,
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

    try {
      const decoded = await this.auth.verifyIdToken(token, this.checkRevoked);
      req.user = {
        id: decoded.uid,
        email: decoded.email ?? null,
        emailVerified: decoded.email_verified ?? false,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private extractToken(req: Request): string | null {
    const [type, token] = req.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' && token ? token : null;
  }
}
