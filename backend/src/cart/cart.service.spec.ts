import { BadRequestException } from '@nestjs/common';
import { PromoType } from '@prisma/client';
import { CartService } from './cart.service';

describe('CartService', () => {
  let service: CartService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      storeSettings: {
        findUnique: jest.fn().mockResolvedValue({
          freeShippingThresholdCents: 5900,
          codFeeCents: 190,
        }),
      },
      shippingMethod: {
        findUnique: jest.fn().mockResolvedValue({
          code: 'HOME',
          priceCents: 490,
        }),
      },
      cart: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      cartItem: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      product: {
        findUnique: jest.fn(),
      },
      productVariant: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      promoCode: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    service = new CartService(prismaMock);
  });

  it('computes subtotal 5170 and total 5660 with 490 shipping below 5900', async () => {
    prismaMock.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      promoCode: null,
      items: [
        {
          productId: 'p1',
          quantity: 1,
          product: {
            slug: 'chantilly-de-mangue',
            name: 'Chantilly de Mangue',
            priceCents: 1890,
            volumeMl: 200,
            stock: 100,
            isActive: true,
            images: [{ url: '/uploads/products/mangue.png' }],
          },
        },
        {
          productId: 'p2',
          quantity: 1,
          product: {
            slug: 'chantilly-de-cacao',
            name: 'Chantilly de Cacao',
            priceCents: 1690,
            volumeMl: 200,
            stock: 100,
            isActive: true,
            images: [{ url: '/uploads/products/cacao.png' }],
          },
        },
        {
          productId: 'p3',
          quantity: 1,
          product: {
            slug: 'chantilly-karite-vanille-sugar',
            name: 'Chantilly Karité Vanille Sugar',
            priceCents: 1590,
            volumeMl: 200,
            stock: 100,
            isActive: true,
            images: [{ url: '/uploads/products/vanille-sugar.png' }],
          },
        },
      ],
    });

    const cart = await service.formatCartById('cart-1');
    expect(cart.itemCount).toBe(3);
    expect(cart.subtotalCents).toBe(5170);
    expect(cart.discountCents).toBe(0);
    expect(cart.shippingEstimateCents).toBe(490);
    expect(cart.freeShippingRemainingCents).toBe(730);
    expect(cart.totalCents).toBe(5660);
  });

  it('applies BIENVENUE10 (-10%) and computes free shipping when >= 5900', async () => {
    prismaMock.cart.findUnique.mockResolvedValue({
      id: 'cart-2',
      promoCode: {
        code: 'BIENVENUE10',
        type: PromoType.PERCENT,
        value: 10,
        minSubtotalCents: 0,
        startsAt: null,
        endsAt: null,
        maxUses: null,
        usedCount: 0,
        isActive: true,
      },
      items: [
        {
          productId: 'p1',
          quantity: 4,
          product: {
            slug: 'chantilly-de-mangue',
            name: 'Chantilly de Mangue',
            priceCents: 1890,
            volumeMl: 200,
            stock: 100,
            isActive: true,
            images: [{ url: '/uploads/products/mangue.png' }],
          },
        },
      ],
    });

    const cart = await service.formatCartById('cart-2');
    expect(cart.subtotalCents).toBe(7560);
    expect(cart.discountCents).toBe(756);
    expect(cart.shippingEstimateCents).toBe(0);
    expect(cart.freeShippingRemainingCents).toBe(0);
    expect(cart.totalCents).toBe(6804);
  });

  it('rejects adding more than available stock', async () => {
    prismaMock.product.findUnique.mockResolvedValue({
      id: 'p1',
      name: 'Chantilly de Mangue',
      stock: 2,
      isActive: true,
    });
    prismaMock.cart.findUnique.mockResolvedValue({ id: 'cart-1' });
    prismaMock.cartItem.findFirst.mockResolvedValue({ id: 'ci-1', quantity: 1 });

    const req = { cookies: { cart_token: 'tok' } } as any;
    const res = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    await expect(
      service.addItem(req, res, { productId: 'p1', quantity: 2 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects adding a coming-soon product to the cart', async () => {
    prismaMock.product.findUnique.mockResolvedValue({
      id: 'p-soon',
      name: 'Nouvelle Chantilly',
      stock: 50,
      isActive: true,
      isComingSoon: true,
    });

    const req = { cookies: { cart_token: 'tok' } } as any;
    const res = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    await expect(
      service.addItem(req, res, { productId: 'p-soon', quantity: 1 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('resolves guest cart from X-Cart-Token fallback header and refreshes cookie', async () => {
    prismaMock.cart.findUnique.mockResolvedValue({
      id: 'cart-fallback',
      userId: null,
      anonymousToken: 'tok-from-header',
      promoCode: null,
      items: [],
    });

    const req = {
      cookies: {},
      headers: { 'x-cart-token': 'tok-from-header' },
    } as any;
    const res = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    const cart = await service.getCart(req, res);
    expect(prismaMock.cart.findUnique).toHaveBeenCalledWith({
      where: { anonymousToken: 'tok-from-header' },
    });
    expect(res.cookie).toHaveBeenCalledWith(
      'cart_token',
      'tok-from-header',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
    expect(cart.cartToken).toBe('tok-from-header');
  });

  it('checks all duplicate cart_token values from raw Cookie header', async () => {
    const foundCart = {
      id: 'cart-second-cookie',
      userId: null,
      anonymousToken: 'new-domain-tok',
      promoCode: null,
      items: [],
    };
    prismaMock.cart.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(foundCart)
      .mockResolvedValueOnce(foundCart);

    const req = {
      cookies: { cart_token: 'stale-host-tok' },
      headers: {
        cookie: 'cart_token=stale-host-tok; cart_token=new-domain-tok',
      },
    } as any;
    const res = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    const cart = await service.getCart(req, res);
    expect(prismaMock.cart.findUnique).toHaveBeenNthCalledWith(1, {
      where: { anonymousToken: 'stale-host-tok' },
    });
    expect(prismaMock.cart.findUnique).toHaveBeenNthCalledWith(2, {
      where: { anonymousToken: 'new-domain-tok' },
    });
    expect(cart.cartToken).toBe('new-domain-tok');
  });

  it('computes BUY_X_GET_Y (1 acheté, 1 offert) giving cheapest items free', async () => {
    prismaMock.cart.findUnique.mockResolvedValue({
      id: 'cart-bogo',
      promoCode: {
        code: 'BOGO11',
        type: PromoType.BUY_X_GET_Y,
        value: 0,
        buyQuantity: 1,
        getQuantity: 1,
        scope: 'ALL',
        productIds: [],
        minSubtotalCents: 0,
        startsAt: null,
        endsAt: null,
        maxUses: null,
        usedCount: 0,
        isActive: true,
      },
      items: [
        {
          productId: 'p1',
          quantity: 2,
          product: {
            slug: 'p1',
            name: 'Soin A',
            priceCents: 1000,
            volumeMl: 200,
            stock: 50,
            rangeId: 'r1',
            isActive: true,
            isComingSoon: false,
            images: [],
          },
        },
        {
          productId: 'p2',
          quantity: 2,
          product: {
            slug: 'p2',
            name: 'Soin B',
            priceCents: 700,
            volumeMl: 200,
            stock: 50,
            rangeId: 'r2',
            isActive: true,
            isComingSoon: false,
            images: [],
          },
        },
      ],
    });

    const cart = await service.formatCartById('cart-bogo');
    // 4 items (700, 700, 1000, 1000) -> 2 cheapest free = 1400 discount
    expect(cart.subtotalCents).toBe(3400);
    expect(cart.discountCents).toBe(1400);
    expect(cart.promo?.label).toBe('1 acheté, 1 offert');
  });

  it('computes BUY_X_GET_Y (2 achetés, 1 offert) and shows promoHint when 1 item missing', async () => {
    prismaMock.promoCode.findMany.mockResolvedValue([
      {
        code: 'DUO3',
        type: PromoType.BUY_X_GET_Y,
        value: 0,
        buyQuantity: 2,
        getQuantity: 1,
        scope: 'ALL',
        productIds: [],
        isAutoApply: true,
        minSubtotalCents: 0,
        startsAt: null,
        endsAt: null,
        maxUses: null,
        usedCount: 0,
        isActive: true,
      },
    ]);
    prismaMock.cart.findUnique.mockResolvedValue({
      id: 'cart-hint',
      promoCode: null,
      items: [
        {
          productId: 'p1',
          quantity: 2,
          product: {
            slug: 'p1',
            name: 'Soin A',
            priceCents: 950,
            volumeMl: 200,
            stock: 50,
            rangeId: 'r1',
            isActive: true,
            isComingSoon: false,
            images: [],
          },
        },
      ],
    });

    const cart = await service.formatCartById('cart-hint');
    expect(cart.promo).toBeNull();
    expect(cart.discountCents).toBe(0);
    expect(cart.promoHint).toContain('Ajoutez 1 article');
  });

  it('computes SALE_PRICE and respects RANGE scope', async () => {
    prismaMock.promoCode.findMany.mockResolvedValue([
      {
        code: 'PURE790',
        type: PromoType.SALE_PRICE,
        value: 790,
        scope: 'RANGE',
        rangeId: 'range-corps',
        productIds: [],
        isAutoApply: true,
        minSubtotalCents: 0,
        startsAt: null,
        endsAt: null,
        maxUses: null,
        usedCount: 0,
        isActive: true,
      },
    ]);
    prismaMock.cart.findUnique.mockResolvedValue({
      id: 'cart-sale',
      promoCode: null,
      items: [
        {
          productId: 'p1',
          quantity: 2,
          product: {
            slug: 'p1',
            name: 'Chantilly Corps',
            priceCents: 950,
            volumeMl: 200,
            stock: 50,
            rangeId: 'range-corps',
            isActive: true,
            isComingSoon: false,
            images: [],
          },
        },
        {
          productId: 'p2',
          quantity: 1,
          product: {
            slug: 'p2',
            name: 'Chantilly Cheveux',
            priceCents: 1200,
            volumeMl: 200,
            stock: 50,
            rangeId: 'range-cheveux',
            isActive: true,
            isComingSoon: false,
            images: [],
          },
        },
      ],
    });

    const cart = await service.formatCartById('cart-sale');
    // Only p1 (range-corps) discounted: (950 - 790) * 2 = 320
    expect(cart.discountCents).toBe(320);
    expect(cart.promo?.isAutoApplied).toBe(true);
    expect(cart.promo?.code).toBe('PURE790');
  });

  it('uses product salePriceCents as unitPriceCents and preserves original price', async () => {
    prismaMock.cart.findUnique.mockResolvedValue({
      id: 'cart-product-sale',
      promoCode: null,
      items: [
        {
          id: 'ci-sale',
          productId: 'p1',
          variantId: null,
          quantity: 2,
          variant: null,
          product: {
            slug: 'chantilly-coco',
            name: 'Chantilly Coco',
            priceCents: 800,
            salePriceCents: 500,
            volumeMl: 200,
            stock: 10,
            rangeId: 'r1',
            isActive: true,
            isComingSoon: false,
            images: [],
          },
        },
      ],
    });

    const cart = await service.formatCartById('cart-product-sale');
    expect(cart.items[0].originalUnitPriceCents).toBe(800);
    expect(cart.items[0].unitPriceCents).toBe(500);
    expect(cart.items[0].isOnSale).toBe(true);
    expect(cart.subtotalCents).toBe(1000);
  });

  it('adds and formats a specific ProductVariant with its own price, salePrice and stock', async () => {
    prismaMock.product.findUnique.mockResolvedValue({
      id: 'p1',
      name: 'Chantilly Karité',
      stock: 0,
      isActive: true,
      isComingSoon: false,
    });
    prismaMock.productVariant.findFirst.mockResolvedValue({
      id: 'v-500',
      productId: 'p1',
      optionType: 'Taille',
      optionValue: '500 ml',
      priceCents: 1800,
      salePriceCents: 1500,
      volumeMl: 500,
      stock: 4,
      isActive: true,
    });
    prismaMock.cart.findUnique.mockResolvedValue({
      id: 'cart-var',
      promoCode: null,
      items: [
        {
          id: 'ci-v1',
          productId: 'p1',
          variantId: 'v-500',
          quantity: 2,
          variant: {
            id: 'v-500',
            optionType: 'Taille',
            optionValue: '500 ml',
            priceCents: 1800,
            salePriceCents: 1500,
            volumeMl: 500,
            stock: 4,
            imageUrl: null,
            isActive: true,
          },
          product: {
            slug: 'chantilly-karite',
            name: 'Chantilly Karité',
            priceCents: 900,
            salePriceCents: null,
            volumeMl: 200,
            stock: 4,
            rangeId: 'r1',
            isActive: true,
            isComingSoon: false,
            images: [{ url: '/images/test.png' }],
          },
        },
      ],
    });
    prismaMock.cartItem.findFirst.mockResolvedValue(null);
    prismaMock.cartItem.create.mockResolvedValue({ id: 'ci-v1' });

    const req = { cookies: { cart_token: 'tok' } } as any;
    const res = { cookie: jest.fn(), clearCookie: jest.fn() } as any;

    const cart = await service.addItem(req, res, {
      productId: 'p1',
      variantId: 'v-500',
      quantity: 2,
    });

    expect(prismaMock.cartItem.create).toHaveBeenCalledWith({
      data: {
        cartId: 'cart-var',
        productId: 'p1',
        variantId: 'v-500',
        quantity: 2,
      },
    });
    expect(cart.items[0].variantId).toBe('v-500');
    expect(cart.items[0].variantName).toBe('Taille : 500 ml');
    expect(cart.items[0].unitPriceCents).toBe(1500);
    expect(cart.items[0].originalUnitPriceCents).toBe(1800);
    expect(cart.items[0].volumeMl).toBe(500);
    expect(cart.subtotalCents).toBe(3000);
  });
});
