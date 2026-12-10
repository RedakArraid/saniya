import { PaymentMethod, PromoType } from '@prisma/client';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  let service: CheckoutService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      shippingMethod: {
        findFirst: jest.fn().mockResolvedValue({
          code: 'HOME',
          name: 'Livraison à domicile',
          delay: '2 à 5 jours ouvrés',
          priceCents: 490,
          isActive: true,
        }),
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
    expect(quote.shippingCents).toBe(490);
    expect(quote.codFeeCents).toBe(190);
    expect(quote.totalCents).toBe(5850);
  });

  it('grants free shipping only for FR >= 5900 or FREE_SHIPPING promo', async () => {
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
    expect(bePaid.shippingCents).toBe(490);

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
});
