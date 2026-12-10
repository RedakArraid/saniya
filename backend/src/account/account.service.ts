import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrderStatus, PaymentStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { Response } from 'express';
import Stripe from 'stripe';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from '../auth/auth.service';
import {
  serializeOrderDetail,
  serializeOrderSummary,
  serializeUser,
} from '../common/utils/serializers';
import { InvoiceService } from '../orders/invoice.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ChangePasswordDto,
  CreateAddressDto,
  DeleteAccountDto,
  UpdateAddressDto,
  UpdateProfileDto,
} from './dto/account.dto';

@Injectable()
export class AccountService {
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly invoiceService: InvoiceService,
  ) {
    const stripeKey = this.config.get<string>('STRIPE_SECRET_KEY');
    this.stripe = stripeKey ? new Stripe(stripeKey) : null;
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.isAnonymized) {
      throw new NotFoundException('Utilisateur introuvable.');
    }
    return serializeUser(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.isAnonymized) {
      throw new NotFoundException('Utilisateur introuvable.');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.firstName !== undefined
          ? { firstName: dto.firstName.trim() }
          : {}),
        ...(dto.lastName !== undefined
          ? { lastName: dto.lastName.trim() }
          : {}),
        ...(dto.phone !== undefined
          ? { phone: dto.phone ? dto.phone.trim() : null }
          : {}),
        ...(dto.newsletterOptIn !== undefined
          ? { newsletterOptIn: dto.newsletterOptIn }
          : {}),
      },
    });

    if (dto.newsletterOptIn !== undefined) {
      if (dto.newsletterOptIn) {
        await this.prisma.newsletterSubscriber.upsert({
          where: { email: updated.email },
          update: {},
          create: {
            email: updated.email,
            unsubscribeToken: crypto.randomBytes(20).toString('hex'),
          },
        });
      } else {
        await this.prisma.newsletterSubscriber.deleteMany({
          where: { email: updated.email },
        });
      }
    }

    return serializeUser(updated);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.isAnonymized) {
      throw new NotFoundException('Utilisateur introuvable.');
    }

    if (user.passwordHash) {
      const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
      if (!valid) {
        throw new UnauthorizedException('Le mot de passe actuel est incorrect.');
      }
    }

    const passwordHash = await argon2.hash(dto.newPassword);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { ok: true };
  }

  async exportData(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        addresses: true,
        orders: {
          orderBy: { createdAt: 'desc' },
          include: {
            items: true,
            statusHistory: { orderBy: { createdAt: 'asc' } },
          },
        },
        reviews: true,
        favorites: {
          include: {
            product: { select: { id: true, slug: true, name: true } },
          },
        },
      },
    });

    if (!user || user.isAnonymized) {
      throw new NotFoundException('Utilisateur introuvable.');
    }

    return {
      exportedAt: new Date().toISOString(),
      user: serializeUser(user),
      addresses: user.addresses,
      orders: user.orders.map((o) => serializeOrderDetail(o)),
      reviews: user.reviews,
      favorites: user.favorites.map((f) => f.product),
    };
  }

  async deleteAccount(userId: string, dto: DeleteAccountDto, res: Response) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.isAnonymized) {
      throw new NotFoundException('Utilisateur introuvable.');
    }

    if (user.passwordHash) {
      if (!dto?.password) {
        throw new BadRequestException(
          'Veuillez saisir votre mot de passe pour confirmer la suppression.',
        );
      }
      const valid = await argon2.verify(user.passwordHash, dto.password);
      if (!valid) {
        throw new UnauthorizedException('Mot de passe incorrect.');
      }
    }

    const oldEmail = user.email;
    const anonymizedEmail = `deleted-${user.id}@anonymized.local`;

    await this.prisma.$transaction(async (tx) => {
      await tx.address.deleteMany({ where: { userId } });
      await tx.favorite.deleteMany({ where: { userId } });
      await tx.refreshToken.deleteMany({ where: { userId } });
      await tx.passwordResetToken.deleteMany({ where: { userId } });
      await tx.cart.deleteMany({ where: { userId } });
      await tx.newsletterSubscriber.deleteMany({ where: { email: oldEmail } });

      // Keep orders for accounting, anonymize contact details on user
      await tx.user.update({
        where: { id: userId },
        data: {
          email: anonymizedEmail,
          passwordHash: null,
          firstName: 'Utilisateur',
          lastName: 'Supprimé',
          phone: null,
          googleId: null,
          facebookId: null,
          newsletterOptIn: false,
          isAnonymized: true,
        },
      });
    });

    const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
    const clearOpts = {
      httpOnly: true,
      sameSite: 'lax' as const,
      path: '/',
      secure: process.env.APP_URL?.startsWith('https://') ?? false,
      ...(cookieDomain ? { domain: cookieDomain } : {}),
    };
    res.clearCookie(ACCESS_COOKIE_NAME, clearOpts);
    res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);
    return { ok: true };
  }

  // Addresses
  async listAddresses(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createAddress(userId: string, dto: CreateAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.address.count({ where: { userId } });
      const makeDefault = dto.isDefault || existingCount === 0;

      if (makeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          userId,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          line1: dto.line1.trim(),
          line2: dto.line2?.trim() || null,
          postalCode: dto.postalCode.trim(),
          city: dto.city.trim(),
          country: (dto.country || 'FR').trim().toUpperCase(),
          phone: dto.phone.trim(),
          isDefault: makeDefault,
        },
      });
    });
  }

  async updateAddress(userId: string, id: string, dto: UpdateAddressDto) {
    const existing = await this.prisma.address.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Adresse introuvable.');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true, id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.address.update({
        where: { id },
        data: {
          ...(dto.firstName !== undefined
            ? { firstName: dto.firstName.trim() }
            : {}),
          ...(dto.lastName !== undefined
            ? { lastName: dto.lastName.trim() }
            : {}),
          ...(dto.line1 !== undefined ? { line1: dto.line1.trim() } : {}),
          ...(dto.line2 !== undefined
            ? { line2: dto.line2 ? dto.line2.trim() : null }
            : {}),
          ...(dto.postalCode !== undefined
            ? { postalCode: dto.postalCode.trim() }
            : {}),
          ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
          ...(dto.country !== undefined
            ? { country: dto.country.trim().toUpperCase() }
            : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
      });
    });
  }

  async deleteAddress(userId: string, id: string) {
    const existing = await this.prisma.address.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Adresse introuvable.');
    }

    await this.prisma.address.delete({ where: { id } });

    if (existing.isDefault) {
      const next = await this.prisma.address.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      if (next) {
        await this.prisma.address.update({
          where: { id: next.id },
          data: { isDefault: true },
        });
      }
    }

    return { ok: true };
  }

  async setDefaultAddress(userId: string, id: string) {
    const existing = await this.prisma.address.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Adresse introuvable.');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
      return tx.address.update({
        where: { id },
        data: { isDefault: true },
      });
    });
  }

  // Orders
  async listOrders(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: {
        userId,
        paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.REFUNDED] },
      },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });
    return orders.map(serializeOrderSummary);
  }

  async getOrder(userId: string, number: string) {
    const order = await this.prisma.order.findFirst({
      where: { userId, number: number.trim() },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }
    return serializeOrderDetail(order);
  }

  async cancelOrder(userId: string, number: string) {
    const order = await this.prisma.order.findFirst({
      where: { userId, number: number.trim() },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }

    if (
      order.status !== OrderStatus.CONFIRMED &&
      order.status !== OrderStatus.PENDING_PAYMENT
    ) {
      throw new BadRequestException(
        'Cette commande ne peut plus être annulée.',
      );
    }

    let nextPaymentStatus = order.paymentStatus;
    if (order.paymentStatus === PaymentStatus.PAID) {
      const paymentMode = (
        this.config.get<string>('PAYMENT_MODE') || 'mock'
      ).toLowerCase();
      if (
        paymentMode === 'stripe' &&
        order.stripePaymentIntentId &&
        this.stripe
      ) {
        await this.stripe.refunds.create({
          payment_intent: order.stripePaymentIntentId,
        });
      }
      nextPaymentStatus = PaymentStatus.REFUNDED;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.CANCELLED,
          paymentStatus: nextPaymentStatus,
          statusHistory: {
            create: {
              status: OrderStatus.CANCELLED,
              note: 'Commande annulée par le client',
            },
          },
        },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });

      if (order.paymentStatus === PaymentStatus.PAID) {
        for (const item of order.items) {
          if (item.productId) {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }

      return ord;
    });

    return serializeOrderDetail(updated);
  }

  async getOrderInvoice(userId: string, number: string) {
    const order = await this.prisma.order.findFirst({
      where: { userId, number: number.trim() },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }
    if (
      order.paymentStatus !== PaymentStatus.PAID &&
      order.paymentStatus !== PaymentStatus.REFUNDED
    ) {
      throw new BadRequestException(
        'La facture est disponible uniquement pour les commandes payées.',
      );
    }
    const buffer = await this.invoiceService.generateInvoicePdf(order);
    return { buffer, filename: `facture-${order.number}.pdf` };
  }
}
