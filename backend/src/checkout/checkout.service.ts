import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { PaymentMethod, PromoType } from '@prisma/client';
import { Request, Response } from 'express';
import { BoxtalService } from '../boxtal/boxtal.service';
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

export interface RelaySearchInput {
  postalCode?: string;
  city?: string;
  country?: string;
  networks?: string[];
}

const EUROPE_COUNTRY_CODES = new Set([
  'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES',
  'FI', 'GB', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV',
  'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
]);

const EUROPE_FLAT_SHIPPING_CENTS = 990;

export type ShippingZone = 'FR_METRO' | 'EUROPE' | 'WORLD';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cartService: CartService,
    @Optional() private readonly boxtalService?: BoxtalService,
  ) {}

  async getShippingMethods() {
    return this.prisma.shippingMethod.findMany({
      where: { isActive: true },
      orderBy: { position: 'asc' },
    });
  }

  async getRelayPoints(input?: string | RelaySearchInput) {
    const params: RelaySearchInput =
      typeof input === 'string' ? { postalCode: input } : input || {};

    if (this.boxtalService?.isConfigured()) {
      return this.boxtalService.searchParcelPoints({
        postalCode: params.postalCode,
        city: params.city,
        countryIsoCode: params.country || 'FR',
        networks: params.networks,
      });
    }

    const postalCode = (params.postalCode || '75012').trim() || '75012';
    const prefix = postalCode.slice(0, 2);
    const city = params.city?.trim() || CITY_BY_PREFIX[prefix] || 'Centre-Ville';
    const seedNum = postalCode
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

    const templates = [
      {
        suffix: '01',
        network: 'POFR',
        carrierLabel: 'Colissimo',
        name: 'La Poste / PickUp — Tabac Presse du Marché',
        street: `${(seedNum % 40) + 12} Rue de la République`,
        hours: 'Lun-Sam : 08h30 - 19h30',
      },
      {
        suffix: '02',
        network: 'MONR',
        carrierLabel: 'Mondial Relay',
        name: 'Mondial Relay — Épicerie Bio Nature',
        street: `${(seedNum % 30) + 5} Avenue Jean Jaurès`,
        hours: 'Mar-Dim : 09h00 - 20h00',
      },
      {
        suffix: '03',
        network: 'SOGP',
        carrierLabel: 'Relais Colis',
        name: 'Relais Colis — Pressing Central',
        street: `${(seedNum % 50) + 22} Boulevard Voltaire`,
        hours: 'Lun-Sam : 09h00 - 19h00',
      },
      {
        suffix: '04',
        network: 'CHRP',
        carrierLabel: 'Chronopost',
        name: 'Chronopost Shop2Shop — Librairie des Arts',
        street: `${(seedNum % 25) + 3} Place du Palais`,
        hours: 'Lun-Sam : 09h30 - 18h30',
      },
    ];

    const normalizedFilter = params.networks?.map((n) =>
      n.trim().toUpperCase().replace(/_NETWORK$/, '').replace(/^COLI$/, 'POFR'),
    );
    const filtered =
      normalizedFilter && normalizedFilter.length > 0
        ? templates.filter((t) => normalizedFilter.includes(t.network))
        : templates;

    return filtered.map((t) => ({
      id: `relay-${postalCode}-${t.suffix}`,
      code: `relay-${postalCode}-${t.suffix}`,
      name: t.name,
      address: t.street,
      postalCode,
      city,
      country: (params.country || 'FR').toUpperCase(),
      network: t.network,
      carrierLabel: t.carrierLabel,
      hours: t.hours,
    }));
  }

  private resolvePricingZone(country: string, postalCode?: string): ShippingZone {
    const c = (country || 'FR').trim().toUpperCase();
    const cp = (postalCode || '').trim();
    if (c === 'FR') {
      return /^9[78]\d{3}$/.test(cp) ? 'WORLD' : 'FR_METRO';
    }
    if (EUROPE_COUNTRY_CODES.has(c)) {
      return 'EUROPE';
    }
    return 'WORLD';
  }

  async getShippingOffers(
    req: Request,
    res: Response,
    params: { country?: string; postalCode?: string; city?: string },
    userId?: string,
  ) {
    const cart = await this.cartService.getCart(req, res, userId);
    const settings = await this.prisma.storeSettings.findUnique({
      where: { id: 1 },
    });
    const freeShippingThresholdCents =
      settings?.freeShippingThresholdCents ?? 5900;
    const afterDiscountCents = Math.max(
      0,
      cart.subtotalCents - cart.discountCents,
    );
    const hasFreeShippingPromo = cart.promo?.type === PromoType.FREE_SHIPPING;
    const country = (params.country || 'FR').trim().toUpperCase();
    const postalCode = (params.postalCode || '').trim();
    const zone = this.resolvePricingZone(country, postalCode);
    const isFranceMetro = zone === 'FR_METRO';
    const isFreeShipping =
      cart.itemCount > 0 &&
      ((afterDiscountCents >= freeShippingThresholdCents && isFranceMetro) ||
        hasFreeShippingPromo);

    const offers =
      this.boxtalService?.isConfigured() && postalCode.length >= 4
        ? await this.boxtalService.getShippingQuotes({
            country,
            postalCode,
            city: params.city,
            itemCount: Math.max(1, cart.itemCount),
          })
        : [];

    const pricingMode: 'flat' | 'boxtal' | 'fallback' =
      zone === 'WORLD'
        ? offers.length > 0
          ? 'boxtal'
          : 'fallback'
        : 'flat';

    return {
      source: offers.length > 0 ? ('boxtal' as const) : ('fallback' as const),
      pricingMode,
      zone,
      europePriceCents: EUROPE_FLAT_SHIPPING_CENTS,
      isFreeShipping,
      freeShippingThresholdCents,
      offers,
    };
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
    const country = dto.country.trim().toUpperCase();
    const postalCode = (dto.postalCode || '').trim();
    const zone = this.resolvePricingZone(country, postalCode);
    const isFranceMetro = zone === 'FR_METRO';

    const isFreeShipping =
      cart.itemCount > 0 &&
      ((afterDiscountCents >= freeShippingThresholdCents && isFranceMetro) ||
        hasFreeShippingPromo);

    const baseRateCents =
      zone === 'FR_METRO' ? method.priceCents : EUROPE_FLAT_SHIPPING_CENTS;

    let shippingCents =
      cart.itemCount === 0 ? 0 : isFreeShipping ? 0 : baseRateCents;
    let shippingMethodName =
      zone === 'EUROPE'
        ? `${method.name} — Europe`
        : `${method.name} (${method.delay})`;
    let boxtalOfferCode: string | null = null;
    let boxtalOfferLabel: string | null = null;
    let shippingSource: 'boxtal' | 'fallback' = 'fallback';
    let pricingMode: 'flat' | 'boxtal' | 'fallback' =
      zone === 'WORLD' ? 'fallback' : 'flat';

    if (this.boxtalService?.isConfigured() && postalCode.length >= 4) {
      const targetDeliveryType = method.code === 'RELAY' ? 'RELAY' : 'HOME';
      const offers = await this.boxtalService.getShippingQuotes({
        country,
        postalCode,
        city: dto.city,
        itemCount: Math.max(1, cart.itemCount),
      });
      const matching = offers.filter(
        (o) => o.deliveryType === targetDeliveryType,
      );
      if (matching.length > 0) {
        const requestedCode = dto.boxtalOfferCode?.trim().toLowerCase();
        const selectedOffer =
          (requestedCode
            ? matching.find((o) => o.code.toLowerCase() === requestedCode)
            : undefined) ?? matching[0];

        boxtalOfferCode = selectedOffer.code;
        boxtalOfferLabel = `${selectedOffer.carrierLabel} — ${selectedOffer.serviceLabel}`;
        shippingSource = 'boxtal';

        if (zone === 'WORLD') {
          pricingMode = 'boxtal';
          shippingMethodName = `${selectedOffer.carrierLabel} — ${selectedOffer.serviceLabel} (${selectedOffer.delayLabel})`;
          shippingCents =
            cart.itemCount === 0
              ? 0
              : isFreeShipping
                ? 0
                : selectedOffer.priceCents;
        }
      }
    }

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
      shippingMethodName,
      boxtalOfferCode,
      boxtalOfferLabel,
      shippingSource,
      pricingMode,
      zone,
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
