import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PromoType } from '@prisma/client';
import * as crypto from 'crypto';
import { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { AddCartItemDto, ApplyPromoDto, UpdateCartItemDto } from './dto/cart.dto';

const COOKIE_SUFFIX = process.env.COOKIE_SUFFIX || '';
export const CART_COOKIE_NAME = `cart_token${COOKIE_SUFFIX}`;
const CART_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export interface CartResponse {
  items: {
    productId: string;
    slug: string;
    name: string;
    imageUrl: string;
    volumeMl: number;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
    stock: number;
  }[];
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  promo: {
    code: string;
    type: PromoType;
    value: number;
  } | null;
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
      defaultShippingCents: homeMethod?.priceCents ?? 490,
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
        if (!product || !product.isActive || product.isComingSoon || product.stock <= 0) continue;

        const existing = userCart.items.find(
          (it) => it.productId === anonItem.productId,
        );
        const mergedQty = Math.min(
          product.stock,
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

  isPromoCurrentlyValid(promo: any, subtotalCents: number): {
    valid: boolean;
    reason?: string;
  } {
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
    if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
      return {
        valid: false,
        reason: 'Ce code promo a atteint sa limite d\'utilisation.',
      };
    }
    if (subtotalCents < promo.minSubtotalCents) {
      const minEur = (promo.minSubtotalCents / 100).toFixed(2).replace('.', ',');
      return {
        valid: false,
        reason: `Ce code promo nécessite un montant minimum de ${minEur} €.`,
      };
    }
    return { valid: true };
  }

  computeDiscount(
    promo: any,
    subtotalCents: number,
  ): { discountCents: number; hasFreeShippingPromo: boolean } {
    if (!promo) return { discountCents: 0, hasFreeShippingPromo: false };
    const { valid } = this.isPromoCurrentlyValid(promo, subtotalCents);
    if (!valid) return { discountCents: 0, hasFreeShippingPromo: false };

    if (promo.type === PromoType.PERCENT) {
      const discount = Math.min(
        subtotalCents,
        Math.round((subtotalCents * promo.value) / 100),
      );
      return { discountCents: discount, hasFreeShippingPromo: false };
    }
    if (promo.type === PromoType.FIXED) {
      return {
        discountCents: Math.min(subtotalCents, promo.value),
        hasFreeShippingPromo: false,
      };
    }
    if (promo.type === PromoType.FREE_SHIPPING) {
      return { discountCents: 0, hasFreeShippingPromo: true };
    }
    return { discountCents: 0, hasFreeShippingPromo: false };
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
        shippingEstimateCents: 0,
        freeShippingRemainingCents: freeShippingThresholdCents,
        freeShippingThresholdCents,
        totalCents: 0,
        cartToken: null,
      };
    }

    const activeItems = cart.items.filter(
      (it) => it.product && it.product.isActive && !it.product.isComingSoon,
    );
    const items = activeItems.map((it) => ({
      productId: it.productId,
      slug: it.product.slug,
      name: it.product.name,
      imageUrl: it.product.images[0]?.url ?? '/images/placeholder.png',
      volumeMl: it.product.volumeMl,
      unitPriceCents: it.product.priceCents,
      quantity: it.quantity,
      lineTotalCents: it.product.priceCents * it.quantity,
      stock: it.product.stock,
    }));

    const itemCount = items.reduce((sum, it) => sum + it.quantity, 0);
    const subtotalCents = items.reduce((sum, it) => sum + it.lineTotalCents, 0);

    const promoValid =
      cart.promoCode &&
      this.isPromoCurrentlyValid(cart.promoCode, subtotalCents).valid;

    const { discountCents, hasFreeShippingPromo } = promoValid
      ? this.computeDiscount(cart.promoCode, subtotalCents)
      : { discountCents: 0, hasFreeShippingPromo: false };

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
      promo:
        promoValid && cart.promoCode
          ? {
              code: cart.promoCode.code,
              type: cart.promoCode.type,
              value: cart.promoCode.value,
            }
          : null,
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

    const existing = await this.prisma.cartItem.findUnique({
      where: {
        cartId_productId: { cartId: cart.id, productId: product.id },
      },
    });

    const newQuantity = (existing?.quantity ?? 0) + dto.quantity;
    if (newQuantity > product.stock) {
      throw new BadRequestException(
        `Stock insuffisant pour ${product.name} (disponible : ${product.stock}).`,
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
          quantity: newQuantity,
        },
      });
    }

    return this.formatCartById(cart.id);
  }

  async updateItem(
    req: Request,
    res: Response,
    productId: string,
    dto: UpdateCartItemDto,
    userId?: string,
  ): Promise<CartResponse> {
    const cart = await this.resolveOrCreateCart(req, res, userId, false);
    if (!cart) {
      throw new NotFoundException('Panier introuvable.');
    }

    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId } },
      include: { product: true },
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

    if (dto.quantity > existing.product.stock) {
      throw new BadRequestException(
        `Stock insuffisant pour ${existing.product.name} (disponible : ${existing.product.stock}).`,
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
    productId: string,
    userId?: string,
  ): Promise<CartResponse> {
    const cart = await this.resolveOrCreateCart(req, res, userId, false);
    if (!cart) {
      return this.formatCartById(null);
    }
    await this.prisma.cartItem.deleteMany({
      where: { cartId: cart.id, productId },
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

    const check = this.isPromoCurrentlyValid(promo, currentCart.subtotalCents);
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
