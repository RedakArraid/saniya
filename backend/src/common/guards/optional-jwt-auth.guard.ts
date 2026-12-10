import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import * as crypto from 'crypto';
import { Request } from 'express';
import { serializeUser } from '../utils/serializers';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly prisma?: PrismaService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await super.canActivate(context);
    } catch {
      // Optional auth: ignore invalid or missing access tokens
    }

    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: any }>();

    if (!req.user && this.prisma) {
      const refreshCookieName = `sb_refresh${process.env.COOKIE_SUFFIX || ''}`;
      const rawRefresh = req?.cookies?.[refreshCookieName] as string | undefined;
      if (rawRefresh && typeof rawRefresh === 'string') {
        try {
          const tokenHash = crypto
            .createHash('sha256')
            .update(rawRefresh)
            .digest('hex');
          const stored = await this.prisma.refreshToken.findUnique({
            where: { tokenHash },
            include: { user: true },
          });
          if (
            stored &&
            stored.revokedAt === null &&
            stored.expiresAt > new Date() &&
            stored.user &&
            !stored.user.isAnonymized
          ) {
            req.user = serializeUser(stored.user);
          }
        } catch {
          // Non-blocking fallback: continue as guest if lookup fails
        }
      }
    }

    return true;
  }

  handleRequest<TUser = any>(_err: any, user: TUser): TUser | null {
    return user || null;
  }
}
