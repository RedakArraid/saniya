import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { RawBodyRequest } from '@nestjs/common/interfaces';
import { Request } from 'express';
import Stripe from 'stripe';
import { CART_COOKIE_NAME } from '../cart/cart.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { resolvePaymentMode } from '../common/utils/format';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  MockPaymentConfirmDto,
  PaypalCaptureDto,
  StripeVerifyDto,
} from './dto/payments.dto';

@Injectable()
export class PaymentsService {
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly ordersService: OrdersService,
  ) {
    const stripeKey = this.config.get<string>('STRIPE_SECRET_KEY');
    this.stripe = stripeKey ? new Stripe(stripeKey) : null;
  }

  private getPaymentMode(): string {
    return resolvePaymentMode(this.config);
  }

  private async resolveStripePaymentDetails(
    pi: Stripe.PaymentIntent,
  ): Promise<{ note: string; isPaypal: boolean }> {
    let pm: Stripe.PaymentMethod | null = null;
    if (pi.payment_method && typeof pi.payment_method === 'object') {
      pm = pi.payment_method as Stripe.PaymentMethod;
    } else if (typeof pi.payment_method === 'string' && this.stripe) {
      try {
        pm = await this.stripe.paymentMethods.retrieve(pi.payment_method);
      } catch {
        pm = null;
      }
    }

    if (pm?.type === 'paypal') {
      return {
        note: 'Paiement validé via PayPal (Stripe)',
        isPaypal: true,
      };
    }
    const walletType = pm?.card?.wallet?.type;
    if (walletType === 'apple_pay') {
      return {
        note: 'Paiement validé via Apple Pay (Stripe)',
        isPaypal: false,
      };
    }
    if (walletType === 'google_pay') {
      return {
        note: 'Paiement validé via Google Pay (Stripe)',
        isPaypal: false,
      };
    }
    return {
      note: 'Paiement validé par carte bancaire (Stripe)',
      isPaypal: false,
    };
  }

  async mockConfirm(dto: MockPaymentConfirmDto, req: Request) {
    if (this.getPaymentMode() !== 'mock') {
      throw new BadRequestException(
        'Le paiement simulé est désactivé en mode réel.',
      );
    }

    const order = await this.prisma.order.findUnique({
      where: { number: dto.orderNumber.trim() },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }
    if (order.guestAccessToken !== dto.guestAccessToken) {
      throw new ForbiddenException('Jeton de commande invalide.');
    }
    if (order.paymentStatus === PaymentStatus.PAID) {
      return { status: 'PAID', orderNumber: order.number };
    }

    const cleanCard = (dto.cardNumber || '').replace(/\s+/g, '');
    if (cleanCard.endsWith('0002')) {
      await this.prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.FAILED,
          statusHistory: {
            create: {
              status: order.status,
              note: 'Paiement refusé par votre banque (carte de test refusée).',
            },
          },
        },
      });
      return {
        status: 'FAILED',
        orderNumber: order.number,
        message: 'Paiement refusé par votre banque (carte de test refusée).',
      };
    }

    const note =
      order.paymentMethod === PaymentMethod.PAYPAL
        ? 'Paiement validé via PayPal (mode test)'
        : 'Paiement validé par carte bancaire';
    const anonToken = req.cookies?.[CART_COOKIE_NAME] as string | undefined;

    await this.ordersService.finalizePaidOrder(order.number, note, anonToken);

    return { status: 'PAID', orderNumber: order.number };
  }

  async handleStripeWebhook(req: RawBodyRequest<Request>, signature?: string) {
    const webhookSecret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!this.stripe || !webhookSecret || !signature || !req.rawBody) {
      throw new BadRequestException('Signature Stripe invalide ou manquante.');
    }

    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(
        req.rawBody,
        signature,
        webhookSecret,
      );
    } catch {
      throw new BadRequestException('Signature Stripe invalide.');
    }

    if (event.type === 'payment_intent.succeeded') {
      const pi = event.data.object as Stripe.PaymentIntent;
      const orderNumber = pi.metadata?.orderNumber;
      const order = orderNumber
        ? await this.prisma.order.findUnique({ where: { number: orderNumber } })
        : await this.prisma.order.findUnique({
            where: { stripePaymentIntentId: pi.id },
          });

      if (order) {
        const { note, isPaypal } = await this.resolveStripePaymentDetails(pi);
        if (isPaypal && order.paymentMethod !== PaymentMethod.PAYPAL) {
          await this.prisma.order.update({
            where: { id: order.id },
            data: { paymentMethod: PaymentMethod.PAYPAL },
          });
        }
        await this.ordersService.finalizePaidOrder(
          order.number,
          note,
          pi.metadata?.anonCartToken || undefined,
        );
      }
    } else if (event.type === 'payment_intent.payment_failed') {
      const pi = event.data.object as Stripe.PaymentIntent;
      const orderNumber = pi.metadata?.orderNumber;
      const order = orderNumber
        ? await this.prisma.order.findUnique({ where: { number: orderNumber } })
        : await this.prisma.order.findUnique({
            where: { stripePaymentIntentId: pi.id },
          });

      if (order && order.paymentStatus !== PaymentStatus.PAID) {
        await this.prisma.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            statusHistory: {
              create: {
                status: order.status,
                note: 'Échec du paiement Stripe.',
              },
            },
          },
        });
      }
    }

    return { received: true };
  }

  async verifyStripePayment(
    dto: StripeVerifyDto,
    req: Request,
    user?: AuthUser,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { number: dto.orderNumber.trim() },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }

    const isOwner =
      (dto.guestAccessToken &&
        order.guestAccessToken === dto.guestAccessToken) ||
      (user?.id && order.userId === user.id);

    if (!isOwner) {
      throw new ForbiddenException('Accès non autorisé à cette commande.');
    }

    if (order.paymentStatus === PaymentStatus.PAID) {
      return { status: 'PAID', orderNumber: order.number };
    }

    if (!this.stripe || !order.stripePaymentIntentId) {
      return { status: order.paymentStatus, orderNumber: order.number };
    }

    const pi = await this.stripe.paymentIntents.retrieve(
      order.stripePaymentIntentId,
      { expand: ['payment_method'] },
    );

    if (pi.status === 'succeeded') {
      const headerCartToken =
        typeof req.headers?.['x-cart-token'] === 'string'
          ? req.headers['x-cart-token'].trim() || undefined
          : undefined;
      const anonToken =
        (req.cookies?.[CART_COOKIE_NAME] as string | undefined) ||
        headerCartToken ||
        pi.metadata?.anonCartToken ||
        undefined;

      const { note, isPaypal } = await this.resolveStripePaymentDetails(pi);
      if (isPaypal && order.paymentMethod !== PaymentMethod.PAYPAL) {
        await this.prisma.order.update({
          where: { id: order.id },
          data: { paymentMethod: PaymentMethod.PAYPAL },
        });
      }

      await this.ordersService.finalizePaidOrder(
        order.number,
        note,
        anonToken,
      );
      return { status: 'PAID', orderNumber: order.number };
    }

    if (pi.status === 'processing') {
      return { status: 'PROCESSING', orderNumber: order.number };
    }

    return {
      status: 'PENDING',
      orderNumber: order.number,
      stripeStatus: pi.status,
    };
  }

  async paypalCapture(dto: PaypalCaptureDto, req: Request) {
    const order = await this.prisma.order.findUnique({
      where: { number: dto.orderNumber.trim() },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }

    const anonToken = req.cookies?.[CART_COOKIE_NAME] as string | undefined;
    await this.prisma.order.update({
      where: { id: order.id },
      data: { paypalOrderId: dto.paypalOrderId },
    });

    await this.ordersService.finalizePaidOrder(
      order.number,
      'Paiement validé via PayPal',
      anonToken,
    );

    return { status: 'PAID', orderNumber: order.number };
  }
}
