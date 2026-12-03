import { BadRequestException, Injectable } from '@nestjs/common';
import { PaymentMethod, PromoType } from '@prisma/client';
import { Request, Response } from 'express';
import { CartService } from '../cart/cart.service';
import { PrismaService } from '../prisma/prisma.service';
import { CheckoutQuoteDto } from './dto/checkout.dto';

const CITY_BY_PREFIX: Record<string, string> = {
  '75': 'Paris',
  '92': 'Nanterre',
  '93': 'Saint-Denis',
  '94': 'Créteil',
  '69': 'Lyon',
  '13': 'Marseille',
  '33': 'Bordeaux',
  '31': 'Toulouse',
  '59': 'Lille',
  '44': 'Nantes',
  '06': 'Nice',
  '67': 'Strasbourg',
  '34': 'Montpellier',
  '35': 'Rennes',
};

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cartService: CartService,
  ) {}

  async getShippingMethods() {
    return this.prisma.shippingMethod.findMany({
      where: { isActive: true },
      orderBy: { position: 'asc' },
    });
  }

  getRelayPoints(postalCodeRaw?: string) {
    const postalCode = (postalCodeRaw || '75012').trim() || '75012';
    const prefix = postalCode.slice(0, 2);
    const city = CITY_BY_PREFIX[prefix] || 'Centre-Ville';
    const seedNum = postalCode
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

    const templates = [
      {
        suffix: '01',
        name: 'Relais PickUp — Tabac Presse du Marché',
        street: `${(seedNum % 40) + 12} Rue de la République`,
        hours: 'Lun-Sam : 08h30 - 19h30',
      },
      {
        suffix: '02',
        name: 'Mondial Relay — Épicerie Bio Nature',
        street: `${(seedNum % 30) + 5} Avenue Jean Jaurès`,
        hours: 'Mar-Dim : 09h00 - 20h00',
      },
      {
        suffix: '03',
        name: 'Relais Colis — Pressing Central',
        street: `${(seedNum % 50) + 22} Boulevard Voltaire`,
        hours: 'Lun-Sam : 09h00 - 19h00',
      },
      {
        suffix: '04',
        name: 'Chronopost PickUp — Librairie des Arts',
        street: `${(seedNum % 25) + 3} Place du Palais`,
        hours: 'Lun-Sam : 09h30 - 18h30',
      },
    ];

    return templates.map((t) => ({
      id: `relay-${postalCode}-${t.suffix}`,
      name: t.name,
      address: t.street,
      postalCode,
      city,
      hours: t.hours,
    }));
  }

  async computeQuote(
    cart: {
      itemCount: number;
      subtotalCents: number;
      discountCents: number;
      promo: { code: string; type: PromoType; value: number } | null;
    },
    dto: CheckoutQuoteDto,
  ) {
    const method = await this.prisma.shippingMethod.findFirst({
      where: { code: dto.shippingMethodCode.trim().toUpperCase(), isActive: true },
    });
    if (!method) {
      throw new BadRequestException('Mode de livraison invalide.');
    }

    const settings = await this.prisma.storeSettings.findUnique({
      where: { id: 1 },
    });
    const freeShippingThresholdCents =
      settings?.freeShippingThresholdCents ?? 5900;
    const codFeeSetting = settings?.codFeeCents ?? 190;

    const afterDiscountCents = Math.max(
      0,
      cart.subtotalCents - cart.discountCents,
    );
    const hasFreeShippingPromo = cart.promo?.type === PromoType.FREE_SHIPPING;
    const isFrance = dto.country.trim().toUpperCase() === 'FR';

    const isFreeShipping =
      cart.itemCount > 0 &&
      ((afterDiscountCents >= freeShippingThresholdCents && isFrance) ||
        hasFreeShippingPromo);

    const shippingCents =
      cart.itemCount === 0 ? 0 : isFreeShipping ? 0 : method.priceCents;

    const codFeeCents =
      cart.itemCount > 0 && dto.paymentMethod === PaymentMethod.CASH_ON_DELIVERY
        ? codFeeSetting
        : 0;

    const totalCents = afterDiscountCents + shippingCents + codFeeCents;

    return {
      subtotalCents: cart.subtotalCents,
      discountCents: cart.discountCents,
      promo: cart.promo,
      shippingCents,
      codFeeCents,
      totalCents,
      freeShippingThresholdCents,
      isFreeShipping,
      shippingMethodName: `${method.name} (${method.delay})`,
    };
  }

  async getQuote(
    req: Request,
    res: Response,
    dto: CheckoutQuoteDto,
    userId?: string,
  ) {
    const cart = await this.cartService.getCart(req, res, userId);
    const quote = await this.computeQuote(cart, dto);
    const { shippingMethodName: _ignored, ...rest } = quote;
    return rest;
  }
}
