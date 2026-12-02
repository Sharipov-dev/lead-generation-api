import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator.js';
import { SERVICE_TOKEN } from '../service-token.constants.js';

interface ServiceTokenClaims {
  iss?: string;
  aud?: string | string[];
  iat?: unknown;
  exp?: unknown;
}

/**
 * Global guard: every route needs `Authorization: Bearer <service JWT>` from
 * the main API unless marked @Public(). Checks HS256 signature, iss, aud,
 * exp (required) and a lifetime of at most 5 minutes (`exp - iat`).
 * Runs before validation, so an unsigned caller never reaches the model.
 */
@Injectable()
export class ServiceTokenGuard implements CanActivate {
  private readonly logger = new Logger(ServiceTokenGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException('Missing bearer token');

    let claims: ServiceTokenClaims;
    try {
      // secret comes from the JwtModule options in AuthModule
      claims = await this.jwt.verifyAsync<ServiceTokenClaims>(token, {
        algorithms: ['HS256'],
        issuer: SERVICE_TOKEN.issuer,
        audience: SERVICE_TOKEN.audience,
        clockTolerance: SERVICE_TOKEN.clockToleranceSec,
      });
    } catch (err) {
      return this.reject((err as Error).message);
    }

    const problem = lifetimeProblem(claims, Math.floor(Date.now() / 1000));
    if (problem) return this.reject(problem);
    return true;
  }

  /** One opaque 401 for every invalid token; the reason goes to the log only. */
  private reject(reason: string): never {
    this.logger.warn(`Rejected service token: ${reason}`);
    throw new UnauthorizedException('Invalid service token');
  }

  private extractToken(req: Request): string | null {
    const [type, token] = req.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' && token ? token : null;
  }
}

/** jsonwebtoken accepts tokens without exp and with any lifetime; we don't. */
export function lifetimeProblem(
  claims: ServiceTokenClaims,
  nowSec: number,
): string | null {
  const { iat, exp } = claims;
  if (typeof exp !== 'number') return 'exp is required';
  if (typeof iat !== 'number') return 'iat is required';
  if (exp - iat > SERVICE_TOKEN.maxLifetimeSec)
    return `lifetime ${exp - iat}s exceeds ${SERVICE_TOKEN.maxLifetimeSec}s`;
  if (iat > nowSec + SERVICE_TOKEN.clockToleranceSec)
    return 'iat is in the future';
  return null;
}
