import { ExecutionContext } from '@nestjs/common';
import * as crypto from 'crypto';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

describe('OptionalJwtAuthGuard', () => {
  const createContext = (req: any): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    }) as unknown as ExecutionContext;

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps existing JWT user when access token already populated req.user', async () => {
    const prismaMock = {
      refreshToken: { findUnique: jest.fn() },
    };
    const guard = new OptionalJwtAuthGuard(prismaMock as any);
    const parentProto = Object.getPrototypeOf(OptionalJwtAuthGuard.prototype);
    jest.spyOn(parentProto, 'canActivate').mockResolvedValue(true);

    const existingUser = { id: 'user-1', email: 'client@example.com' };
    const req: any = { user: existingUser, cookies: { sb_refresh: 'refresh-tok' } };

    await expect(guard.canActivate(createContext(req))).resolves.toBe(true);
    expect(req.user).toEqual(existingUser);
    expect(prismaMock.refreshToken.findUnique).not.toHaveBeenCalled();
  });

  it('resolves user in read-only mode from valid sb_refresh cookie when access token expired', async () => {
    const userRecord = {
      id: 'user-42',
      email: 'client@example.com',
      firstName: 'Amina',
      lastName: 'Touré',
      phone: '+33600000000',
      role: 'CUSTOMER',
      newsletterOptIn: false,
      isAnonymized: false,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };
    const prismaMock = {
      refreshToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'rt-1',
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
          user: userRecord,
        }),
      },
    };
    const guard = new OptionalJwtAuthGuard(prismaMock as any);
    const parentProto = Object.getPrototypeOf(OptionalJwtAuthGuard.prototype);
    jest.spyOn(parentProto, 'canActivate').mockResolvedValue(true);

    const rawRefresh = 'valid-refresh-secret';
    const expectedHash = crypto.createHash('sha256').update(rawRefresh).digest('hex');
    const req: any = { cookies: { sb_refresh: rawRefresh } };

    await expect(guard.canActivate(createContext(req))).resolves.toBe(true);
    expect(prismaMock.refreshToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: expectedHash },
      include: { user: true },
    });
    expect(req.user).toMatchObject({
      id: 'user-42',
      email: 'client@example.com',
      firstName: 'Amina',
    });
  });

  it('leaves req.user undefined for guest or revoked/expired refresh tokens', async () => {
    const prismaMock = {
      refreshToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'rt-revoked',
          revokedAt: new Date(),
          expiresAt: new Date(Date.now() + 60_000),
          user: { id: 'u1', isAnonymized: false },
        }),
      },
    };
    const guard = new OptionalJwtAuthGuard(prismaMock as any);
    const parentProto = Object.getPrototypeOf(OptionalJwtAuthGuard.prototype);
    jest.spyOn(parentProto, 'canActivate').mockResolvedValue(true);

    const reqGuest: any = { cookies: {} };
    await expect(guard.canActivate(createContext(reqGuest))).resolves.toBe(true);
    expect(reqGuest.user).toBeUndefined();

    const reqRevoked: any = { cookies: { sb_refresh: 'revoked-tok' } };
    await expect(guard.canActivate(createContext(reqRevoked))).resolves.toBe(true);
    expect(reqRevoked.user).toBeUndefined();
  });
});
