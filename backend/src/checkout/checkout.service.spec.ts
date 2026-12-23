import { PaymentMethod, PromoType } from '@prisma/client';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  let service: CheckoutService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      shippingMethod: {
        findFirst: jest.fn(({ where }: any) =>
          Promise.resolve(
            where?.code === 'RELAY'
              ? {
                  code: 'RELAY',
                  name: 'Point relais',
                  delay: '2 à 4 jours ouvrés',
                  priceCents: 490,
                  isActive: true,
                }
              : {
                  code: 'HOME',
                  name: 'Livraison à domicile',
                  delay: '2 à 5 jours ouvrés',
                  priceCents: 690,
                  isActive: true,
                },
          ),
        ),
      },
      storeSettings: {
        findUnique: jest.fn().mockResolvedValue({
          freeShippingThresholdCents: 5900,
          codFeeCents: 190,
        }),
      },
    };
    service = new CheckoutService(prismaMock, {} as any);
  });

  it('generates deterministic relay points for a postal code', async () => {
    const pts1 = await service.getRelayPoints('75012');
    const pts2 = await service.getRelayPoints('75012');
    expect(pts1).toHaveLength(4);
    expect(pts1).toEqual(pts2);
    expect(pts1[0].city).toBe('Paris');
    expect(pts1[0].postalCode).toBe('75012');
  });

  it('adds 190 cents COD fee for CASH_ON_DELIVERY', async () => {
    const quote = await service.computeQuote(
      {
        itemCount: 3,
        subtotalCents: 5170,
        discountCents: 0,
        promo: null,
      },
      {
        shippingMethodCode: 'HOME',
        paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        country: 'FR',
      },
    );
    expect(quote.shippingCents).toBe(690);
    expect(quote.codFeeCents).toBe(190);
    expect(quote.totalCents).toBe(6050);
  });

  it('grants free shipping only for FR >= 5900 or FREE_SHIPPING promo (Europe flat 990)', async () => {
    const frFree = await service.computeQuote(
      { itemCount: 4, subtotalCents: 6000, discountCents: 0, promo: null },
      { shippingMethodCode: 'HOME', paymentMethod: PaymentMethod.CARD, country: 'FR' },
    );
    expect(frFree.isFreeShipping).toBe(true);
    expect(frFree.shippingCents).toBe(0);

    const bePaid = await service.computeQuote(
      { itemCount: 4, subtotalCents: 6000, discountCents: 0, promo: null },
      { shippingMethodCode: 'HOME', paymentMethod: PaymentMethod.CARD, country: 'BE' },
    );
    expect(bePaid.isFreeShipping).toBe(false);
    expect(bePaid.zone).toBe('EUROPE');
    expect(bePaid.shippingCents).toBe(990);

    const promoFree = await service.computeQuote(
      {
        itemCount: 2,
        subtotalCents: 3500,
        discountCents: 0,
        promo: { code: 'LIVRAISON', type: PromoType.FREE_SHIPPING, value: 0 },
      },
      { shippingMethodCode: 'HOME', paymentMethod: PaymentMethod.CARD, country: 'BE' },
    );
    expect(promoFree.isFreeShipping).toBe(true);
    expect(promoFree.shippingCents).toBe(0);
  });

  it('applies zone pricing: FR_METRO (490/690), EUROPE (990), WORLD (live Boxtal)', async () => {
    const boxtalMock = {
      isConfigured: jest.fn().mockReturnValue(true),
      getShippingQuotes: jest.fn().mockResolvedValue([
        {
          code: 'MONR-CpourToi',
          operatorCode: 'MONR',
          carrierLabel: 'Mondial Relay',
          serviceLabel: 'C.pourToi®',
          deliveryType: 'RELAY',
          network: 'MONR',
          priceCents: 461,
          priceExclTaxCents: 384,
          delayLabel: 'Livraison estimée le 30 déc.',
        },
        {
          code: 'POFR-ColissimoAccess',
          operatorCode: 'POFR',
          carrierLabel: 'Colissimo',
          serviceLabel: 'Sans signature',
          deliveryType: 'HOME',
          priceCents: 1850,
          priceExclTaxCents: 1542,
          delayLabel: 'Livraison estimée le 2 janv.',
        },
      ]),
    };
    const svc = new CheckoutService(prismaMock, {} as any, boxtalMock as any);

    // FR_METRO HOME -> 690, preserves Boxtal offer
    const frHome = await svc.computeQuote(
      { itemCount: 1, subtotalCents: 1890, discountCents: 0, promo: null },
      {
        shippingMethodCode: 'HOME',
        paymentMethod: PaymentMethod.CARD,
        country: 'FR',
        postalCode: '75012',
        city: 'Paris',
      },
    );
    expect(frHome.zone).toBe('FR_METRO');
    expect(frHome.pricingMode).toBe('flat');
    expect(frHome.shippingCents).toBe(690);
    expect(frHome.boxtalOfferCode).toBe('POFR-ColissimoAccess');

    // FR_METRO RELAY -> 490, preserves Boxtal offer
    const frRelay = await svc.computeQuote(
      { itemCount: 1, subtotalCents: 1890, discountCents: 0, promo: null },
      {
        shippingMethodCode: 'RELAY',
        paymentMethod: PaymentMethod.CARD,
        country: 'FR',
        postalCode: '75012',
        city: 'Paris',
      },
    );
    expect(frRelay.zone).toBe('FR_METRO');
    expect(frRelay.pricingMode).toBe('flat');
    expect(frRelay.shippingCents).toBe(490);
    expect(frRelay.boxtalOfferCode).toBe('MONR-CpourToi');

    // EUROPE (BE) -> flat 990, even >= 59 €, preserves Boxtal offer
    const beQuote = await svc.computeQuote(
      { itemCount: 4, subtotalCents: 6500, discountCents: 0, promo: null },
      {
        shippingMethodCode: 'HOME',
        paymentMethod: PaymentMethod.CARD,
        country: 'BE',
        postalCode: '1000',
        city: 'Bruxelles',
      },
    );
    expect(beQuote.zone).toBe('EUROPE');
    expect(beQuote.pricingMode).toBe('flat');
    expect(beQuote.isFreeShipping).toBe(false);
    expect(beQuote.shippingCents).toBe(990);
    expect(beQuote.totalCents).toBe(7490);
    expect(beQuote.boxtalOfferCode).toBe('POFR-ColissimoAccess');

    // WORLD (DOM-TOM FR 97400) -> live Boxtal TTC rate
    const domTomQuote = await svc.computeQuote(
      { itemCount: 4, subtotalCents: 6500, discountCents: 0, promo: null },
      {
        shippingMethodCode: 'HOME',
        paymentMethod: PaymentMethod.CARD,
        country: 'FR',
        postalCode: '97400',
        city: 'Saint-Denis',
      },
    );
    expect(domTomQuote.zone).toBe('WORLD');
    expect(domTomQuote.pricingMode).toBe('boxtal');
    expect(domTomQuote.isFreeShipping).toBe(false);
    expect(domTomQuote.shippingCents).toBe(1850);
  });

  it('falls back to 990 cents for WORLD when Boxtal returns no offers', async () => {
    const boxtalMock = {
      isConfigured: jest.fn().mockReturnValue(true),
      getShippingQuotes: jest.fn().mockResolvedValue([]),
    };
    const svc = new CheckoutService(prismaMock, {} as any, boxtalMock as any);

    const quote = await svc.computeQuote(
      { itemCount: 1, subtotalCents: 1890, discountCents: 0, promo: null },
      {
        shippingMethodCode: 'HOME',
        paymentMethod: PaymentMethod.CARD,
        country: 'CI',
        postalCode: '00225',
      },
    );
    expect(quote.zone).toBe('WORLD');
    expect(quote.pricingMode).toBe('fallback');
    expect(quote.shippingSource).toBe('fallback');
    expect(quote.boxtalOfferCode).toBeNull();
    expect(quote.shippingCents).toBe(990);
    expect(quote.totalCents).toBe(2880);
  });
});
