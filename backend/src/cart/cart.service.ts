import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PromoType } from '@prisma/client';
import * as crypto from 'crypto';
import { Request, Response } from 'express';
import { formatPromoLabel, getEffectivePriceCents } from '../common/utils/format';
import { PrismaService } from '../prisma/prisma.service';
import { AddCartItemDto, ApplyPromoDto, UpdateCartItemDto } from './dto/cart.dto';

const COOKIE_SUFFIX = process.env.COOKIE_SUFFIX || '';
export const CART_COOKIE_NAME = `cart_token${COOKIE_SUFFIX}`;
const CART_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export interface CartItemWithRange {
  productId: string;
  rangeId?: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface CartResponse {
  items: {
    id: string;
    productId: string;
    variantId?: string | null;
    variantName?: string | null;
    slug: string;
    name: string;
    imageUrl: string;
    volumeMl: number;
    originalUnitPriceCents: number;
    unitPriceCents: number;
    isOnSale?: boolean;
    quantity: number;
    lineTotalCents: number;
    stock: number;
    rangeId?: string;
  }[];
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  promo: {
    code: string;
    type: PromoType;
    value: number;
    label: string;
    description?: string | null;
    isAutoApplied?: boolean;
    buyQuantity?: number | null;
    getQuantity?: number | null;
  } | null;
  promoHint?: string | null;
  shippingEstimateCents: number;
  freeShippingRemainingCents: number;
  freeShippingThresholdCents: number;
  totalCents: number;
  cartToken?: string | null;
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  private cookieOptions() {
    const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      path: '/',
      secure: process.env.APP_URL?.startsWith('https://') ?? false,
      ...(cookieDomain ? { domain: cookieDomain } : {}),
      maxAge: CART_COOKIE_MAX_AGE,
    };
  }

  setCartCookie(res: Response, token: string) {
    res.cookie(CART_COOKIE_NAME, token, this.cookieOptions());
  }

  clearCartCookie(res: Response) {
    const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
    const base = {
      httpOnly: true,
      sameSite: 'lax' as const,
      path: '/',
      secure: process.env.APP_URL?.startsWith('https://') ?? false,
    };
    if (cookieDomain) {
      res.clearCookie(CART_COOKIE_NAME, {
        ...base,
        domain: cookieDomain,
      });
    }
    res.clearCookie(CART_COOKIE_NAME, base);
  }

  extractAnonymousTokens(req: Request): string[] {
    const tokens: string[] = [];
    const pushUnique = (val?: string | null) => {
      const cleaned = typeof val === 'string' ? val.trim() : '';
      if (cleaned && !tokens.includes(cleaned)) {
        tokens.push(cleaned);
      }
    };

    const rawCookieHeader = req?.headers?.cookie;
    if (typeof rawCookieHeader === 'string' && rawCookieHeader.length > 0) {
      const parts = rawCookieHeader.split(';');
      for (const part of parts) {
        const eqIdx = part.indexOf('=');
        if (eqIdx <= 0) continue;
        const name = part.slice(0, eqIdx).trim();
        if (name !== CART_COOKIE_NAME) continue;
        const rawVal = part.slice(eqIdx + 1).trim();
        try {
          pushUnique(decodeURIComponent(rawVal));
        } catch {
          pushUnique(rawVal);
        }
      }
    }

    pushUnique(req?.cookies?.[CART_COOKIE_NAME] as string | undefined);

    const headerToken = req?.headers?.['x-cart-token'];
    if (typeof headerToken === 'string') {
      pushUnique(headerToken);
    } else if (Array.isArray(headerToken)) {
      headerToken.forEach((t) => pushUnique(t));
    }

    return tokens;
  }

  private async getSettings() {
    const settings = await this.prisma.storeSettings.findUnique({
      where: { id: 1 },
    });
    const homeMethod = await this.prisma.shippingMethod.findUnique({
      where: { code: 'HOME' },
    });
    return {
      freeShippingThresholdCents: settings?.freeShippingThresholdCents ?? 5900,
      defaultShippingCents: homeMethod?.priceCents ?? 690,
    };
  }

  async mergeAnonymousCartToUser(
    anonymousToken: string | undefined,
    userId: string,
    res?: Response,
  ): Promise<void> {
    if (!anonymousToken) return;

    const anonCart = await this.prisma.cart.findUnique({
      where: { anonymousToken },
      include: { items: true },
    });

    if (res) {
      this.clearCartCookie(res);
    }

    if (!anonCart) return;

    const userCart = await this.prisma.cart.findUnique({
      where: { userId },
      include: { items: true },
    });

    if (!userCart) {
      await this.prisma.cart.update({
        where: { id: anonCart.id },
        data: { userId, anonymousToken: null },
      });
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      for (const anonItem of anonCart.items) {
        const product = await tx.product.findUnique({
          where: { id: anonItem.productId },
          select: { stock: true, isActive: true, isComingSoon: true },
        });
        if (!product || !product.isActive || product.isComingSoon) continue;

        let availableStock = product.stock;
        if (anonItem.variantId) {
          const variant = await tx.productVariant.findUnique({
            where: { id: anonItem.variantId },
            select: { stock: true, isActive: true },
          });
          if (!variant || !variant.isActive) continue;
          availableStock = variant.stock;
        }
        if (availableStock <= 0) continue;

        const existing = userCart.items.find(
          (it) =>
            it.productId === anonItem.productId &&
            (it.variantId ?? null) === (anonItem.variantId ?? null),
        );
        const mergedQty = Math.min(
          availableStock,
          (existing?.quantity ?? 0) + anonItem.quantity,
        );
        if (existing) {
          await tx.cartItem.update({
            where: { id: existing.id },
            data: { quantity: mergedQty },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: userCart.id,
              productId: anonItem.productId,
              variantId: anonItem.variantId ?? null,
              quantity: mergedQty,
            },
          });
        }
      }
      if (!userCart.promoCodeId && anonCart.promoCodeId) {
        await tx.cart.update({
          where: { id: userCart.id },
          data: { promoCodeId: anonCart.promoCodeId },
        });
      }
      await tx.cart.delete({ where: { id: anonCart.id } });
    });
  }

  async resolveOrCreateCart(
    req: Request,
    res: Response,
    userId?: string,
    createIfMissing = true,
  ) {
    const tokens = this.extractAnonymousTokens(req);

    if (userId) {
      for (const anonToken of tokens) {
        await this.mergeAnonymousCartToUser(anonToken, userId, res);
      }
      let cart = await this.prisma.cart.findUnique({
        where: { userId },
      });
      if (!cart && createIfMissing) {
        cart = await this.prisma.cart.create({ data: { userId } });
      }
      return cart;
    }

    for (const anonToken of tokens) {
      const existing = await this.prisma.cart.findUnique({
        where: { anonymousToken: anonToken },
      });
      if (existing) {
        if (existing.anonymousToken) {
          this.setCartCookie(res, existing.anonymousToken);
        }
        return existing;
      }
    }

    if (!createIfMissing) {
      return null;
    }

    const newToken = crypto.randomBytes(24).toString('hex');
    const cart = await this.prisma.cart.create({
      data: { anonymousToken: newToken },
    });
    this.setCartCookie(res, newToken);
    return cart;
  }

  getEligibleItems<T extends CartItemWithRange>(promo: any, items: T[]): T[] {
    const scope = promo?.scope || 'ALL';
    if (scope === 'RANGE' && promo?.rangeId) {
      return items.filter((it) => it.rangeId === promo.rangeId);
    }
    if (
      scope === 'PRODUCTS' &&
      Array.isArray(promo?.productIds) &&
      promo.productIds.length > 0
    ) {
      return items.filter((it) => promo.productIds.includes(it.productId));
    }
    return items;
  }

  private isPromoWithinLimits(promo: any): { valid: boolean; reason?: string } {
    if (!promo || !promo.isActive) {
      return { valid: false, reason: 'Ce code promo n\'est plus actif.' };
    }
    const now = new Date();
    if (promo.startsAt && promo.startsAt > now) {
      return { valid: false, reason: 'Ce code promo n\'est pas encore valide.' };
    }
    if (promo.endsAt && promo.endsAt < now) {
      return { valid: false, reason: 'Ce code promo a expiré.' };
    }
    if (promo.maxUses !== null && promo.maxUses !== undefined && promo.usedCount >= promo.maxUses) {
      return {
        valid: false,
        reason: 'Ce code promo a atteint sa limite d\'utilisation.',
      };
    }
    return { valid: true };
  }

  isPromoCurrentlyValid(
    promo: any,
    subtotalCents: number,
    items: CartItemWithRange[] = [],
  ): {
    valid: boolean;
    reason?: string;
  } {
    const limitCheck = this.isPromoWithinLimits(promo);
    if (!limitCheck.valid) return limitCheck;

    if (subtotalCents < (promo.minSubtotalCents ?? 0)) {
      const minEur = ((promo.minSubtotalCents ?? 0) / 100).toFixed(2).replace('.', ',');
      return {
        valid: false,
        reason: `Ce code promo nécessite un montant minimum de ${minEur} €.`,
      };
    }

    if (items.length > 0) {
      const eligible = this.getEligibleItems(promo, items);
      if (promo.scope && promo.scope !== 'ALL' && eligible.length === 0) {
        return {
          valid: false,
          reason: "Cette offre ne s'applique à aucun article de votre panier.",
        };
      }
      if (promo.type === PromoType.BUY_X_GET_Y) {
        const buyQty = Math.max(1, promo.buyQuantity ?? 1);
        const getQty = Math.max(1, promo.getQuantity ?? 1);
        const totalUnits = eligible.reduce((s, it) => s + it.quantity, 0);
        if (totalUnits < buyQty + getQty) {
          return {
            valid: false,
            reason: `Ajoutez au moins ${buyQty + getQty} articles éligibles pour profiter de l'offre ${buyQty} acheté${buyQty > 1 ? 's' : ''}, ${getQty} offert${getQty > 1 ? 's' : ''}.`,
          };
        }
      }
    }

    return { valid: true };
  }

  computeDiscount(
    promo: any,
    subtotalCents: number,
    items: CartItemWithRange[] = [],
  ): { discountCents: number; hasFreeShippingPromo: boolean } {
    if (!promo) return { discountCents: 0, hasFreeShippingPromo: false };
    const { valid } = this.isPromoCurrentlyValid(promo, subtotalCents, items);
    if (!valid) return { discountCents: 0, hasFreeShippingPromo: false };

    const eligible = items.length > 0 ? this.getEligibleItems(promo, items) : [];
    const eligibleSubtotal =
      items.length > 0
        ? eligible.reduce((s, it) => s + it.lineTotalCents, 0)
        : subtotalCents;

    if (promo.type === PromoType.PERCENT) {
      const discount = Math.min(
        eligibleSubtotal,
        Math.round((eligibleSubtotal * promo.value) / 100),
      );
      return { discountCents: discount, hasFreeShippingPromo: false };
    }
    if (promo.type === PromoType.FIXED) {
      return {
        discountCents: Math.min(eligibleSubtotal, promo.value),
        hasFreeShippingPromo: false,
      };
    }
    if (promo.type === PromoType.FREE_SHIPPING) {
      return { discountCents: 0, hasFreeShippingPromo: true };
    }
    if (promo.type === PromoType.SALE_PRICE) {
      if (items.length === 0) {
        return { discountCents: 0, hasFreeShippingPromo: false };
      }
      const discount = eligible.reduce(
        (sum, it) => sum + Math.max(0, it.unitPriceCents - promo.value) * it.quantity,
        0,
      );
      return { discountCents: discount, hasFreeShippingPromo: false };
    }
    if (promo.type === PromoType.BUY_X_GET_Y) {
      if (items.length === 0) {
        return { discountCents: 0, hasFreeShippingPromo: false };
      }
      const unitPrices: number[] = [];
      for (const it of eligible) {
        for (let i = 0; i < it.quantity; i += 1) {
          unitPrices.push(it.unitPriceCents);
        }
      }
      unitPrices.sort((a, b) => a - b);
      const buyQty = Math.max(1, promo.buyQuantity ?? 1);
      const getQty = Math.max(1, promo.getQuantity ?? 1);
      const groupSize = buyQty + getQty;
      const freeUnits = Math.floor(unitPrices.length / groupSize) * getQty;
      const discount = unitPrices
        .slice(0, freeUnits)
        .reduce((sum, price) => sum + price, 0);
      return { discountCents: discount, hasFreeShippingPromo: false };
    }
    return { discountCents: 0, hasFreeShippingPromo: false };
  }

  private computePromoHint(
    candidates: any[],
    items: CartItemWithRange[],
  ): string | null {
    if (items.length === 0) return null;
    for (const promo of candidates) {
      if (promo?.type !== PromoType.BUY_X_GET_Y) continue;
      if (!this.isPromoWithinLimits(promo).valid) continue;
      const eligible = this.getEligibleItems(promo, items);
      const totalUnits = eligible.reduce((s, it) => s + it.quantity, 0);
      if (totalUnits <= 0) continue;
      const buyQty = Math.max(1, promo.buyQuantity ?? 1);
      const getQty = Math.max(1, promo.getQuantity ?? 1);
      const groupSize = buyQty + getQty;
      const remainder = totalUnits % groupSize;
      if (remainder >= buyQty) {
        const missing = groupSize - remainder;
        return `Ajoutez ${missing} article${missing > 1 ? 's' : ''} éligible${missing > 1 ? 's' : ''} pour profiter de l'offre ${buyQty} acheté${buyQty > 1 ? 's' : ''}, ${getQty} offert${getQty > 1 ? 's' : ''} !`;
      }
    }
    return null;
  }

  async formatCartById(cartId: string | null): Promise<CartResponse> {
    const { freeShippingThresholdCents, defaultShippingCents } =
      await this.getSettings();

    if (!cartId) {
      return {
        items: [],
        itemCount: 0,
        subtotalCents: 0,
        discountCents: 0,
        promo: null,
        promoHint: null,
        shippingEstimateCents: 0,
        freeShippingRemainingCents: freeShippingThresholdCents,
        freeShippingThresholdCents,
        totalCents: 0,
        cartToken: null,
      };
    }

    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
      include: {
        promoCode: true,
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            variant: true,
            product: {
              include: {
                images: { orderBy: { position: 'asc' }, take: 1 },
              },
            },
          },
        },
      },
    });

    if (!cart) {
      return {
        items: [],
        itemCount: 0,
        subtotalCents: 0,
        discountCents: 0,
        promo: null,
        promoHint: null,
        shippingEstimateCents: 0,
        freeShippingRemainingCents: freeShippingThresholdCents,
        freeShippingThresholdCents,
        totalCents: 0,
        cartToken: null,
      };
    }

    const activeItems = cart.items.filter(
      (it) =>
        it.product &&
        it.product.isActive &&
        !it.product.isComingSoon &&
        (!it.variantId || (it.variant && it.variant.isActive)),
    );
    const items = activeItems.map((it) => {
      const basePriceCents = it.variant
        ? it.variant.priceCents
        : it.product.priceCents;
      const salePriceCents = it.variant
        ? it.variant.salePriceCents
        : it.product.salePriceCents;
      const unitPriceCents = getEffectivePriceCents(
        basePriceCents,
        salePriceCents,
      );
      const variantName = it.variant
        ? `${it.variant.optionType} : ${it.variant.optionValue}`
        : null;
      return {
        id: it.id,
        productId: it.productId,
        variantId: it.variantId ?? null,
        variantName,
        slug: it.product.slug,
        name: it.product.name,
        imageUrl:
          it.variant?.imageUrl ||
          it.product.images[0]?.url ||
          '/images/placeholder.png',
        volumeMl: it.variant?.volumeMl ?? it.product.volumeMl,
        originalUnitPriceCents: basePriceCents,
        unitPriceCents,
        isOnSale: unitPriceCents < basePriceCents,
        quantity: it.quantity,
        lineTotalCents: unitPriceCents * it.quantity,
        stock: it.variant ? it.variant.stock : it.product.stock,
        rangeId: it.product.rangeId,
      };
    });

    const itemCount = items.reduce((sum, it) => sum + it.quantity, 0);
    const subtotalCents = items.reduce((sum, it) => sum + it.lineTotalCents, 0);

    const autoPromos =
      typeof this.prisma.promoCode?.findMany === 'function'
        ? ((await this.prisma.promoCode.findMany({
            where: { isActive: true, isAutoApply: true },
          })) ?? [])
        : [];

    let appliedPromo: any = null;
    let isAutoApplied = false;
    let discountCents = 0;
    let hasFreeShippingPromo = false;

    if (
      cart.promoCode &&
      this.isPromoCurrentlyValid(cart.promoCode, subtotalCents, items).valid
    ) {
      appliedPromo = cart.promoCode;
      isAutoApplied = false;
      const calc = this.computeDiscount(cart.promoCode, subtotalCents, items);
      discountCents = calc.discountCents;
      hasFreeShippingPromo = calc.hasFreeShippingPromo;
    } else if (itemCount > 0 && autoPromos.length > 0) {
      let bestSavings = 0;
      for (const p of autoPromos) {
        if (!this.isPromoCurrentlyValid(p, subtotalCents, items).valid) continue;
        const calc = this.computeDiscount(p, subtotalCents, items);
        const effectiveSavings =
          calc.discountCents + (calc.hasFreeShippingPromo ? defaultShippingCents : 0);
        if (effectiveSavings > bestSavings) {
          bestSavings = effectiveSavings;
          appliedPromo = p;
          isAutoApplied = true;
          discountCents = calc.discountCents;
          hasFreeShippingPromo = calc.hasFreeShippingPromo;
        }
      }
    }

    const hintCandidates = [
      ...(cart.promoCode ? [cart.promoCode] : []),
      ...autoPromos,
    ];
    const promoHint = this.computePromoHint(hintCandidates, items);

    const afterDiscountCents = Math.max(0, subtotalCents - discountCents);

    let shippingEstimateCents = 0;
    let freeShippingRemainingCents = freeShippingThresholdCents;

    if (itemCount === 0) {
      shippingEstimateCents = 0;
      freeShippingRemainingCents = freeShippingThresholdCents;
    } else if (
      hasFreeShippingPromo ||
      afterDiscountCents >= freeShippingThresholdCents
    ) {
      shippingEstimateCents = 0;
      freeShippingRemainingCents = 0;
    } else {
      shippingEstimateCents = defaultShippingCents;
      freeShippingRemainingCents = freeShippingThresholdCents - afterDiscountCents;
    }

    const totalCents = afterDiscountCents + shippingEstimateCents;

    return {
      items,
      itemCount,
      subtotalCents,
      discountCents,
      promo: appliedPromo
        ? {
            code: appliedPromo.code,
            type: appliedPromo.type,
            value: appliedPromo.value,
            label: formatPromoLabel(appliedPromo),
            description: appliedPromo.description ?? null,
            isAutoApplied,
            buyQuantity: appliedPromo.buyQuantity ?? null,
            getQuantity: appliedPromo.getQuantity ?? null,
          }
        : null,
      promoHint,
      shippingEstimateCents,
      freeShippingRemainingCents,
      freeShippingThresholdCents,
      totalCents,
      cartToken: !cart.userId ? (cart.anonymousToken ?? null) : null,
    };
  }

  async getCart(req: Request, res: Response, userId?: string): Promise<CartResponse> {
    const cart = await this.resolveOrCreateCart(req, res, userId, false);
    return this.formatCartById(cart?.id ?? null);
  }

  async addItem(
    req: Request,
    res: Response,
    dto: AddCartItemDto,
    userId?: string,
  ): Promise<CartResponse> {
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });
    if (!product || !product.isActive) {
      throw new NotFoundException('Produit introuvable.');
    }
    if (product.isComingSoon) {
      throw new BadRequestException(
        'Ce produit sera bientôt disponible et ne peut pas encore être commandé.',
      );
    }

    const cart = await this.resolveOrCreateCart(req, res, userId, true);
    if (!cart) {
      throw new BadRequestException('Impossible de créer le panier.');
    }

    let resolvedVariant: any = null;
    if (dto.variantId) {
      resolvedVariant = await this.prisma.productVariant.findFirst({
        where: { id: dto.variantId, productId: product.id, isActive: true },
      });
      if (!resolvedVariant) {
        throw new NotFoundException('Variante introuvable.');
      }
    } else if (typeof this.prisma.productVariant?.findMany === 'function') {
      const activeVariants =
        (await this.prisma.productVariant.findMany({
          where: { productId: product.id, isActive: true },
          orderBy: { position: 'asc' },
        })) ?? [];
      if (activeVariants.length > 0) {
        resolvedVariant =
          activeVariants.find((v: any) => v.stock > 0) ?? activeVariants[0];
      }
    }

    const availableStock = resolvedVariant
      ? resolvedVariant.stock
      : product.stock;

    const existing = await this.prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: product.id,
        variantId: resolvedVariant?.id ?? null,
      },
    });

    const newQuantity = (existing?.quantity ?? 0) + dto.quantity;
    if (newQuantity > availableStock) {
      const label = resolvedVariant
        ? `${product.name} (${resolvedVariant.optionValue})`
        : product.name;
      throw new BadRequestException(
        `Stock insuffisant pour ${label} (disponible : ${availableStock}).`,
      );
    }

    if (existing) {
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQuantity },
      });
    } else {
      await this.prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: product.id,
          variantId: resolvedVariant?.id ?? null,
          quantity: newQuantity,
        },
      });
    }

    return this.formatCartById(cart.id);
  }

  async updateItem(
    req: Request,
    res: Response,
    itemIdOrProductId: string,
    dto: UpdateCartItemDto,
    userId?: string,
  ): Promise<CartResponse> {
    const cart = await this.resolveOrCreateCart(req, res, userId, false);
    if (!cart) {
      throw new NotFoundException('Panier introuvable.');
    }

    const existing = await this.prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        OR: [
          { id: itemIdOrProductId },
          { productId: itemIdOrProductId, variantId: null },
        ],
      },
      include: { product: true, variant: true },
    });
    if (!existing) {
      throw new NotFoundException('Article absent du panier.');
    }

    if (dto.quantity === 0) {
      await this.prisma.cartItem.delete({ where: { id: existing.id } });
      return this.formatCartById(cart.id);
    }

    if (!existing.product.isActive) {
      throw new NotFoundException('Ce produit n\'est plus disponible.');
    }
    if (existing.product.isComingSoon) {
      throw new BadRequestException(
        'Ce produit sera bientôt disponible et ne peut pas encore être commandé.',
      );
    }
    if (existing.variantId && (!existing.variant || !existing.variant.isActive)) {
      throw new NotFoundException('Cette variante n\'est plus disponible.');
    }

    const availableStock = existing.variant
      ? existing.variant.stock
      : existing.product.stock;

    if (dto.quantity > availableStock) {
      throw new BadRequestException(
        `Stock insuffisant pour ${existing.product.name} (disponible : ${availableStock}).`,
      );
    }

    await this.prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: dto.quantity },
    });

    return this.formatCartById(cart.id);
  }

  async removeItem(
    req: Request,
    res: Response,
    itemIdOrProductId: string,
    userId?: string,
  ): Promise<CartResponse> {
    const cart = await this.resolveOrCreateCart(req, res, userId, false);
    if (!cart) {
      return this.formatCartById(null);
    }
    await this.prisma.cartItem.deleteMany({
      where: {
        cartId: cart.id,
        OR: [
          { id: itemIdOrProductId },
          { productId: itemIdOrProductId },
        ],
      },
    });
    return this.formatCartById(cart.id);
  }

  async clearCart(
    req: Request,
    res: Response,
    userId?: string,
  ): Promise<CartResponse> {
    const cart = await this.resolveOrCreateCart(req, res, userId, false);
    if (!cart) {
      return this.formatCartById(null);
    }
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await this.prisma.cart.update({
      where: { id: cart.id },
      data: { promoCodeId: null },
    });
    return this.formatCartById(cart.id);
  }

  async applyPromo(
    req: Request,
    res: Response,
    dto: ApplyPromoDto,
    userId?: string,
  ): Promise<CartResponse> {
    const cart = await this.resolveOrCreateCart(req, res, userId, true);
    if (!cart) {
      throw new BadRequestException('Panier introuvable.');
    }

    const normalizedCode = dto.code.trim().toUpperCase();
    const promo = await this.prisma.promoCode.findUnique({
      where: { code: normalizedCode },
    });
    if (!promo) {
      throw new BadRequestException('Code promo invalide.');
    }

    const currentCart = await this.formatCartById(cart.id);
    if (currentCart.itemCount === 0) {
      throw new BadRequestException(
        'Ajoutez un article à votre panier avant d\'appliquer un code promo.',
      );
    }

    const check = this.isPromoCurrentlyValid(
      promo,
      currentCart.subtotalCents,
      currentCart.items,
    );
    if (!check.valid) {
      throw new BadRequestException(check.reason || 'Code promo inapplicable.');
    }

    await this.prisma.cart.update({
      where: { id: cart.id },
      data: { promoCodeId: promo.id },
    });

    return this.formatCartById(cart.id);
  }

  async removePromo(
    req: Request,
    res: Response,
    userId?: string,
  ): Promise<CartResponse> {
    const cart = await this.resolveOrCreateCart(req, res, userId, false);
    if (!cart) {
      return this.formatCartById(null);
    }
    await this.prisma.cart.update({
      where: { id: cart.id },
      data: { promoCodeId: null },
    });
    return this.formatCartById(cart.id);
  }
}
