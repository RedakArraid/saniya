import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { Request, Response } from 'express';
import { CartService } from '../cart/cart.service';
import { serializeUser } from '../common/utils/serializers';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
} from './dto/auth.dto';

const COOKIE_SUFFIX = process.env.COOKIE_SUFFIX || '';
export const ACCESS_COOKIE_NAME = `sb_access${COOKIE_SUFFIX}`;
export const REFRESH_COOKIE_NAME = `sb_refresh${COOKIE_SUFFIX}`;
const ACCESS_TTL_MS = 15 * 60 * 1000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly cartService: CartService,
  ) {}

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private baseCookieOptions() {
    const appUrl = this.config.get<string>('APP_URL') || '';
    const cookieDomain = this.config.get<string>('COOKIE_DOMAIN') || undefined;
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      path: '/',
      secure: appUrl.startsWith('https://'),
      ...(cookieDomain ? { domain: cookieDomain } : {}),
    };
  }

  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
    remember: boolean,
  ) {
    const base = this.baseCookieOptions();
    res.cookie(ACCESS_COOKIE_NAME, accessToken, {
      ...base,
      ...(remember ? { maxAge: ACCESS_TTL_MS } : {}),
    });
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...base,
      ...(remember ? { maxAge: REFRESH_TTL_MS } : {}),
    });
  }

  clearAuthCookies(res: Response) {
    const base = this.baseCookieOptions();
    res.clearCookie(ACCESS_COOKIE_NAME, base);
    res.clearCookie(REFRESH_COOKIE_NAME, base);
  }

  private async issueSession(user: any, res: Response, remember = true) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = await this.jwt.signAsync(payload, {
      secret:
        this.config.get<string>('JWT_ACCESS_SECRET') || 'dev_access_secret',
      expiresIn: '15m',
    });

    const rawRefresh = crypto.randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(rawRefresh);
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    this.setAuthCookies(res, accessToken, rawRefresh, remember);
  }

  async register(dto: RegisterDto, req: Request, res: Response) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException(
        'Un compte existe déjà avec cette adresse e-mail.',
      );
    }

    const passwordHash = await argon2.hash(dto.password);
    const newsletterOptIn = Boolean(dto.newsletterOptIn);

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        phone: dto.phone?.trim() || null,
        newsletterOptIn,
      },
    });

    if (newsletterOptIn) {
      await this.prisma.newsletterSubscriber.upsert({
        where: { email },
        update: {},
        create: {
          email,
          unsubscribeToken: crypto.randomBytes(20).toString('hex'),
        },
      });
    }

    for (const anonToken of this.cartService.extractAnonymousTokens(req)) {
      await this.cartService.mergeAnonymousCartToUser(anonToken, user.id, res);
    }
    await this.issueSession(user, res, true);
    await this.mail.sendWelcome(user.email, user.firstName);

    return { user: serializeUser(user) };
  }

  async login(dto: LoginDto, req: Request, res: Response) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || user.isAnonymized || !user.passwordHash) {
      throw new UnauthorizedException('Adresse e-mail ou mot de passe incorrect.');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Adresse e-mail ou mot de passe incorrect.');
    }

    const remember = dto.remember !== false;
    for (const anonToken of this.cartService.extractAnonymousTokens(req)) {
      await this.cartService.mergeAnonymousCartToUser(anonToken, user.id, res);
    }
    await this.issueSession(user, res, remember);

    return { user: serializeUser(user) };
  }

  async logout(req: Request, res: Response) {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (rawRefresh) {
      const tokenHash = this.hashToken(rawRefresh);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    this.clearAuthCookies(res);
    return { ok: true };
  }

  async refresh(req: Request, res: Response) {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawRefresh) {
      throw new UnauthorizedException('Session expirée, veuillez vous reconnecter.');
    }

    const tokenHash = this.hashToken(rawRefresh);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !stored ||
      stored.revokedAt !== null ||
      stored.expiresAt < new Date() ||
      !stored.user ||
      stored.user.isAnonymized
    ) {
      this.clearAuthCookies(res);
      throw new UnauthorizedException('Session expirée, veuillez vous reconnecter.');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    await this.issueSession(stored.user, res, true);
    return { user: serializeUser(stored.user) };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user && !user.isAnonymized) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = this.hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      await this.mail.sendPasswordReset(user.email, user.firstName, rawToken);
    }

    return {
      ok: true,
      message:
        'Si un compte correspond à cette adresse e-mail, un lien de réinitialisation vient d\'être envoyé.',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashToken(dto.token.trim());
    const stored = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !stored ||
      stored.usedAt !== null ||
      stored.expiresAt < new Date() ||
      !stored.user ||
      stored.user.isAnonymized
    ) {
      throw new BadRequestException(
        'Le lien de réinitialisation est invalide ou a expiré.',
      );
    }

    const passwordHash = await argon2.hash(dto.password);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: stored.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: stored.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { ok: true };
  }

  async findOrCreateOAuthUser(params: {
    provider: 'google' | 'facebook';
    providerId: string;
    email?: string;
    firstName: string;
    lastName: string;
  }) {
    const providerField =
      params.provider === 'google' ? 'googleId' : 'facebookId';

    let user = await this.prisma.user.findFirst({
      where: { [providerField]: params.providerId },
    });

    if (!user && params.email) {
      const normalized = params.email.trim().toLowerCase();
      const byEmail = await this.prisma.user.findUnique({
        where: { email: normalized },
      });
      if (byEmail && !byEmail.isAnonymized) {
        user = await this.prisma.user.update({
          where: { id: byEmail.id },
          data: { [providerField]: params.providerId },
        });
      }
    }

    if (!user) {
      const fallbackEmail =
        params.email?.trim().toLowerCase() ||
        `${params.provider}_${params.providerId}@oauth.saniyabeauty.local`;
      user = await this.prisma.user.create({
        data: {
          email: fallbackEmail,
          firstName: params.firstName,
          lastName: params.lastName,
          [providerField]: params.providerId,
        },
      });
      await this.mail.sendWelcome(user.email, user.firstName);
    }

    return user;
  }

  async handleOAuthLogin(user: any, req: Request, res: Response) {
    for (const anonToken of this.cartService.extractAnonymousTokens(req)) {
      await this.cartService.mergeAnonymousCartToUser(anonToken, user.id, res);
    }
    await this.issueSession(user, res, true);
    const appUrl = this.config.get<string>('APP_URL') || 'http://localhost:8088';
    return `${appUrl}/compte`;
  }
}
