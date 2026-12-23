import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import * as crypto from 'crypto';
import { Request, Response } from 'express';
import Stripe from 'stripe';
import { BoxtalService } from '../boxtal/boxtal.service';
import { CartService } from '../cart/cart.service';
import { CheckoutService } from '../checkout/checkout.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { resolvePaymentMode } from '../common/utils/format';
import { serializeOrderDetail } from '../common/utils/serializers';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto, TrackOrderDto } from './dto/orders.dto';
import { InvoiceService } from './invoice.service';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cartService: CartService,
    private readonly checkoutService: CheckoutService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly invoiceService: InvoiceService,
    private readonly boxtalService: BoxtalService,
  ) {
    const stripeKey = this.config.get<string>('STRIPE_SECRET_KEY');
    this.stripe = stripeKey ? new Stripe(stripeKey) : null;
  }

  private getPaymentMode(): string {
    return resolvePaymentMode(this.config);
  }

  async createOrder(
    req: Request,
    res: Response,
    dto: CreateOrderDto,
    user?: AuthUser,
  ) {
    const methodCode = dto.shippingMethodCode.trim().toUpperCase();
    if (methodCode === 'RELAY' && !dto.relayPoint) {
      throw new BadRequestException('Veuillez sélectionner un point relais.');
    }

    const cart = await this.cartService.resolveOrCreateCart(
      req,
      res,
      user?.id,
      false,
    );
    if (!cart) {
      throw new BadRequestException('Votre panier est vide.');
    }

    const formattedCart = await this.cartService.formatCartById(cart.id);
    if (formattedCart.itemCount === 0) {
      throw new BadRequestException('Votre panier est vide.');
    }

    if (dto.paymentMethod === PaymentMethod.CASH_ON_DELIVERY) {
      throw new BadRequestException(
        "Le paiement à la livraison n'est plus disponible. Veuillez régler en ligne par carte bancaire, Apple Pay ou PayPal.",
      );
    }

    const quote = await this.checkoutService.computeQuote(formattedCart, {
      shippingMethodCode: methodCode,
      paymentMethod: dto.paymentMethod,
      country: dto.shippingAddress.country,
      postalCode: dto.shippingAddress.postalCode,
      city: dto.shippingAddress.city,
      boxtalOfferCode: dto.boxtalOfferCode,
    });

    const isCod = false;
    const paymentMode = this.getPaymentMode();
    if (dto.paymentMethod === PaymentMethod.CARD && paymentMode === 'stripe') {
      if (!this.stripe || !this.config.get<string>('STRIPE_PUBLISHABLE_KEY')?.trim()) {
        throw new BadRequestException(
          'Le paiement en ligne est temporairement indisponible. Veuillez réessayer ultérieurement.',
        );
      }
    }

    const initialStatus = isCod
      ? OrderStatus.CONFIRMED
      : OrderStatus.PENDING_PAYMENT;
    const initialNote = isCod
      ? 'Commande confirmée (paiement à la livraison)'
      : 'Commande créée, en attente de paiement';

    const guestAccessToken = crypto.randomBytes(24).toString('hex');
    const year = new Date().getFullYear();

    const createdOrder = await this.prisma.$transaction(async (tx) => {
      // Vérifier la disponibilité du stock (sans bloquer tant que le paiement n'est pas validé)
      for (const item of formattedCart.items) {
        if (item.variantId) {
          const productOk = await tx.product.findFirst({
            where: { id: item.productId, isActive: true, isComingSoon: false },
            select: { id: true },
          });
          const variantOk = await tx.productVariant.findFirst({
            where: {
              id: item.variantId,
              productId: item.productId,
              isActive: true,
              stock: { gte: item.quantity },
            },
            select: { id: true },
          });
          if (!productOk || !variantOk) {
            throw new BadRequestException(
              `Cette variante (${item.name}${item.variantName ? ` — ${item.variantName}` : ''}) n'est plus disponible ou son stock est insuffisant.`,
            );
          }
        } else {
          const available = await tx.product.findFirst({
            where: {
              id: item.productId,
              isActive: true,
              isComingSoon: false,
              stock: { gte: item.quantity },
            },
            select: { id: true },
          });
          if (!available) {
            throw new BadRequestException(
              `Ce produit (${item.name}) n'est pas encore disponible ou son stock est insuffisant.`,
            );
          }
        }
      }

      if (formattedCart.promo?.code) {
        const promoRecord = await tx.promoCode.findUnique({
          where: { code: formattedCart.promo.code },
          select: { code: true, maxUsesPerCustomer: true },
        });
        if (
          promoRecord?.maxUsesPerCustomer !== null &&
          promoRecord?.maxUsesPerCustomer !== undefined
        ) {
          const customerUses = await tx.order.count({
            where: {
              email: dto.email.trim().toLowerCase(),
              promoCode: promoRecord.code,
              status: { not: OrderStatus.CANCELLED },
              paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.REFUNDED] },
            },
          });
          if (customerUses >= promoRecord.maxUsesPerCustomer) {
            throw new BadRequestException(
              "Vous avez déjà atteint la limite d'utilisation pour cette offre.",
            );
          }
        }
      }

      // Generate SB{year}-{00000}
      const counter = await tx.orderCounter.upsert({
        where: { year },
        create: { year, last: 1 },
        update: { last: { increment: 1 } },
      });
      const orderNumber = `SB${year}-${String(counter.last).padStart(5, '0')}`;

      const normalizedAddress = {
        firstName: dto.shippingAddress.firstName.trim(),
        lastName: dto.shippingAddress.lastName.trim(),
        line1: dto.shippingAddress.line1.trim(),
        line2: dto.shippingAddress.line2?.trim() || null,
        postalCode: dto.shippingAddress.postalCode.trim(),
        city: dto.shippingAddress.city.trim(),
        country: dto.shippingAddress.country.trim().toUpperCase(),
        phone: (dto.shippingAddress.phone || dto.phone).trim(),
      };

      const order = await tx.order.create({
        data: {
          number: orderNumber,
          userId: user?.id ?? null,
          email: dto.email.trim().toLowerCase(),
          phone: dto.phone.trim(),
          status: initialStatus,
          paymentMethod: dto.paymentMethod,
          paymentStatus: PaymentStatus.PENDING,
          shippingMethodCode: methodCode,
          shippingAddress: normalizedAddress,
          relayPoint: dto.relayPoint ?? undefined,
          boxtalOfferCode: quote.boxtalOfferCode ?? null,
          promoCode: formattedCart.promo?.code ?? null,
          discountCents: quote.discountCents,
          subtotalCents: quote.subtotalCents,
          shippingCents: quote.shippingCents,
          codFeeCents: quote.codFeeCents,
          totalCents: quote.totalCents,
          guestAccessToken,
          items: {
            create: formattedCart.items.map((it) => ({
              productId: it.productId,
              variantId: it.variantId ?? null,
              variantName: it.variantName ?? null,
              productName: it.name,
              volumeMl: it.volumeMl,
              imageUrl: it.imageUrl,
              unitPriceCents: it.unitPriceCents,
              quantity: it.quantity,
            })),
          },
          statusHistory: {
            create: {
              status: initialStatus,
              note: initialNote,
            },
          },
        },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });

      if (dto.saveAddress && user) {
        const addressCount = await tx.address.count({
          where: { userId: user.id },
        });
        await tx.address.create({
          data: {
            userId: user.id,
            firstName: normalizedAddress.firstName,
            lastName: normalizedAddress.lastName,
            line1: normalizedAddress.line1,
            line2: normalizedAddress.line2,
            postalCode: normalizedAddress.postalCode,
            city: normalizedAddress.city,
            country: normalizedAddress.country,
            phone: normalizedAddress.phone,
            isDefault: addressCount === 0,
          },
        });
      }

      if (isCod) {
        for (const item of formattedCart.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { salesCount: { increment: item.quantity } },
          });
        }
        if (formattedCart.promo?.code) {
          await tx.promoCode.updateMany({
            where: { code: formattedCart.promo.code },
            data: { usedCount: { increment: 1 } },
          });
        }
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({
          where: { id: cart.id },
          data: { promoCodeId: null },
        });
      }

      return order;
    });

    let payment: {
      type: 'mock' | 'stripe' | 'paypal' | 'cod';
      clientSecret?: string;
      paypalOrderId?: string;
    } = { type: 'mock' };

    if (isCod) {
      payment = { type: 'cod' };
      await this.mail.sendOrderConfirmation(createdOrder);
    } else if (
      dto.paymentMethod === PaymentMethod.CARD &&
      paymentMode === 'stripe'
    ) {
      if (!this.stripe) {
        throw new BadRequestException('Configuration Stripe manquante.');
      }
      const paymentMethodConfig = this.config
        .get<string>('STRIPE_PAYMENT_METHOD_CONFIGURATION')
        ?.trim();
      const pi = await this.stripe.paymentIntents.create({
        amount: createdOrder.totalCents,
        currency: 'eur',
        automatic_payment_methods: { enabled: true },
        ...(paymentMethodConfig
          ? { payment_method_configuration: paymentMethodConfig }
          : {}),
        receipt_email: createdOrder.email,
        description: `Saniya Beauty — Commande ${createdOrder.number}`,
        metadata: {
          orderNumber: createdOrder.number,
          ...(cart.anonymousToken ? { anonCartToken: cart.anonymousToken } : {}),
        },
      });
      await this.prisma.order.update({
        where: { id: createdOrder.id },
        data: { stripePaymentIntentId: pi.id },
      });
      payment = { type: 'stripe', clientSecret: pi.client_secret || undefined };
    } else if (
      dto.paymentMethod === PaymentMethod.PAYPAL &&
      paymentMode !== 'mock' &&
      this.config.get<string>('PAYPAL_CLIENT_ID')
    ) {
      const paypalOrderId = `PP-${createdOrder.number}`;
      await this.prisma.order.update({
        where: { id: createdOrder.id },
        data: { paypalOrderId },
      });
      payment = { type: 'paypal', paypalOrderId };
    } else {
      payment = { type: 'mock' };
    }

    return {
      orderNumber: createdOrder.number,
      guestAccessToken: createdOrder.guestAccessToken,
      payment,
      order: serializeOrderDetail(createdOrder, quote.shippingMethodName),
    };
  }

  async finalizePaidOrder(
    orderNumber: string,
    note: string,
    anonCartToken?: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { number: orderNumber },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });
      if (!order) {
        throw new NotFoundException('Commande introuvable.');
      }
      if (order.paymentStatus === PaymentStatus.PAID) {
        return { order, alreadyPaid: true };
      }

      const claimed = await tx.order.updateMany({
        where: {
          id: order.id,
          paymentStatus: { not: PaymentStatus.PAID },
        },
        data: {
          status: OrderStatus.CONFIRMED,
          paymentStatus: PaymentStatus.PAID,
          paidAt: new Date(),
        },
      });
      if (claimed.count === 0) {
        return { order, alreadyPaid: true };
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          statusHistory: {
            create: {
              status: OrderStatus.CONFIRMED,
              note,
            },
          },
        },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });

      for (const item of updated.items) {
        if (item.variantId && item.productId) {
          const variant = await tx.productVariant.findUnique({
            where: { id: item.variantId },
            select: { stock: true },
          });
          if (variant) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: Math.max(0, variant.stock - item.quantity) },
            });
          }
          const activeVariants = await tx.productVariant.findMany({
            where: { productId: item.productId, isActive: true },
            select: { stock: true },
          });
          const totalStock = activeVariants.reduce((sum, v) => sum + v.stock, 0);
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stock: totalStock,
              salesCount: { increment: item.quantity },
            },
          });
        } else if (item.productId) {
          const prod = await tx.product.findUnique({
            where: { id: item.productId },
            select: { stock: true },
          });
          if (prod) {
            await tx.product.update({
              where: { id: item.productId },
              data: {
                stock: Math.max(0, prod.stock - item.quantity),
                salesCount: { increment: item.quantity },
              },
            });
          }
        }
      }

      if (updated.promoCode) {
        await tx.promoCode.updateMany({
          where: { code: updated.promoCode },
          data: { usedCount: { increment: 1 } },
        });
      }

      if (updated.userId) {
        const userCart = await tx.cart.findUnique({
          where: { userId: updated.userId },
        });
        if (userCart) {
          await tx.cartItem.deleteMany({ where: { cartId: userCart.id } });
          await tx.cart.update({
            where: { id: userCart.id },
            data: { promoCodeId: null },
          });
        }
      }
      if (anonCartToken) {
        const anonCart = await tx.cart.findUnique({
          where: { anonymousToken: anonCartToken },
        });
        if (anonCart) {
          await tx.cartItem.deleteMany({ where: { cartId: anonCart.id } });
          await tx.cart.update({
            where: { id: anonCart.id },
            data: { promoCodeId: null },
          });
        }
      }

      return { order: updated, alreadyPaid: false };
    });

    if (!result.alreadyPaid) {
      await this.mail.sendOrderConfirmation(result.order);
      await this.boxtalService.autoCreateShipmentForOrder(result.order.number);
    }

    return result.order;
  }

  private async findAuthorizedOrder(
    number: string,
    token?: string,
    user?: AuthUser,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { number: number.trim() },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }

    const validGuest = Boolean(token && token === order.guestAccessToken);
    const validUser = Boolean(
      user && (user.role === 'ADMIN' || (order.userId && order.userId === user.id)),
    );

    if (!validGuest && !validUser) {
      throw new ForbiddenException(
        'Vous n\'êtes pas autorisé à consulter cette commande.',
      );
    }

    return order;
  }

  async getOrder(number: string, token?: string, user?: AuthUser) {
    const order = await this.findAuthorizedOrder(number, token, user);
    return serializeOrderDetail(order);
  }

  async trackOrder(dto: TrackOrderDto) {
    const order = await this.prisma.order.findFirst({
      where: {
        number: dto.orderNumber.trim().toUpperCase(),
        email: dto.email.trim().toLowerCase(),
        paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.REFUNDED] },
      },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) {
      throw new NotFoundException(
        'Aucune commande ne correspond à ce numéro et cette adresse e-mail.',
      );
    }
    return {
      ...serializeOrderDetail(order),
      guestAccessToken: order.guestAccessToken,
    };
  }

  async getOrderInvoicePdf(number: string, token?: string, user?: AuthUser) {
    const order = await this.findAuthorizedOrder(number, token, user);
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

  @Cron(CronExpression.EVERY_5_MINUTES)
  async cancelExpiredPendingOrders() {
    const cutoff = new Date(Date.now() - 30 * 60 * 1000);
    const expired = await this.prisma.order.findMany({
      where: {
        createdAt: { lt: cutoff },
        OR: [
          { status: OrderStatus.PENDING_PAYMENT },
          {
            status: OrderStatus.CANCELLED,
            paymentStatus: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
          },
        ],
      },
      select: {
        id: true,
        number: true,
        stripePaymentIntentId: true,
      },
    });

    for (const ord of expired) {
      try {
        if (this.stripe && ord.stripePaymentIntentId) {
          try {
            await this.stripe.paymentIntents.cancel(ord.stripePaymentIntentId);
          } catch {
            // PaymentIntent already canceled or settled; continue cleanup
          }
        }
        await this.prisma.order.deleteMany({
          where: {
            id: ord.id,
            paymentStatus: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
          },
        });
      } catch (err) {
        this.logger.error(
          `Erreur suppression brouillon expiré ${ord.number}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }
  }
}
