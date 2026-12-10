import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ContactStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import * as fs from 'fs';
import { join } from 'path';
import Stripe from 'stripe';
import {
  serializeOrderDetail,
  serializeOrderSummary,
  serializeProductCard,
  serializeProductDetail,
} from '../common/utils/serializers';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewsService } from '../reviews/reviews.service';
import {
  AdminCreateArticleDto,
  AdminCreateFaqDto,
  AdminCreateProductDto,
  AdminCreatePromoDto,
  AdminUpdateArticleDto,
  AdminUpdateFaqDto,
  AdminUpdateMessageDto,
  AdminUpdateOrderStatusDto,
  AdminUpdatePageDto,
  AdminUpdateProductDto,
  AdminUpdatePromoDto,
  AdminUpdateReviewDto,
  AdminUpdateSettingsDto,
} from './dto/admin.dto';

@Injectable()
export class AdminService {
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly reviewsService: ReviewsService,
  ) {
    const stripeKey = this.config.get<string>('STRIPE_SECRET_KEY');
    this.stripe = stripeKey ? new Stripe(stripeKey) : null;
  }

  async getStats() {
    const [
      revenueAgg,
      ordersCount,
      customersCount,
      pendingMessagesCount,
      lowStockProducts,
      topProducts,
      recentOrders,
    ] = await Promise.all([
      this.prisma.order.aggregate({
        where: {
          status: { not: OrderStatus.CANCELLED },
          OR: [
            { paymentStatus: PaymentStatus.PAID },
            { paymentMethod: PaymentMethod.CASH_ON_DELIVERY },
          ],
        },
        _sum: { totalCents: true },
      }),
      this.prisma.order.count({
        where: {
          status: { not: OrderStatus.CANCELLED },
          paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.REFUNDED] },
        },
      }),
      this.prisma.user.count({
        where: { role: UserRole.CUSTOMER, isAnonymized: false },
      }),
      this.prisma.contactMessage.count({
        where: { status: ContactStatus.NEW },
      }),
      this.prisma.product.findMany({
        where: { isActive: true, stock: { lte: 10 } },
        orderBy: { stock: 'asc' },
        take: 10,
        include: {
          range: true,
          images: { orderBy: { position: 'asc' }, take: 1 },
        },
      }),
      this.prisma.product.findMany({
        where: { isActive: true },
        orderBy: { salesCount: 'desc' },
        take: 5,
        include: {
          range: true,
          images: { orderBy: { position: 'asc' }, take: 1 },
        },
      }),
      this.prisma.order.findMany({
        where: {
          paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.REFUNDED] },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { items: true },
      }),
    ]);

    const revenueCents = revenueAgg._sum.totalCents ?? 0;
    const averageOrderCents =
      ordersCount > 0 ? Math.round(revenueCents / ordersCount) : 0;

    return {
      revenueCents,
      ordersCount,
      averageOrderCents,
      customersCount,
      pendingMessagesCount,
      lowStockProducts: lowStockProducts.map(serializeProductCard),
      topProducts: topProducts.map((p) => ({
        ...serializeProductCard(p),
        productId: p.id,
        salesCount: p.salesCount,
        revenueCents: p.priceCents * p.salesCount,
      })),
      recentOrders: recentOrders.map(serializeOrderSummary),
    };
  }

  // Products
  async listProducts() {
    const products = await this.prisma.product.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        range: true,
        images: { orderBy: { position: 'asc' } },
        needs: { include: { need: true } },
        ingredients: {
          orderBy: { position: 'asc' },
          include: { ingredient: true },
        },
      },
    });
    return products.map((p) => ({
      ...serializeProductDetail(p),
      isActive: p.isActive,
      salesCount: p.salesCount,
      rangeId: p.rangeId,
    }));
  }

  async createProduct(dto: AdminCreateProductDto) {
    const product = await this.prisma.product.create({
      data: {
        slug: dto.slug.trim(),
        name: dto.name.trim(),
        rangeId: dto.rangeId,
        subtitle: dto.subtitle.trim(),
        labelTagline: dto.labelTagline.trim(),
        labelTarget: dto.labelTarget?.trim() || '',
        shortDescription: dto.shortDescription.trim(),
        description: dto.description.trim(),
        benefits: dto.benefits,
        usage: dto.usage.trim(),
        highlights: dto.highlights ?? [],
        priceCents: dto.priceCents,
        volumeMl: dto.volumeMl,
        stock: dto.stock,
        isBestSeller: dto.isBestSeller ?? false,
        isActive: dto.isActive ?? true,
        ...(dto.needIds?.length
          ? {
              needs: {
                create: dto.needIds.map((needId) => ({ needId })),
              },
            }
          : {}),
        ...(dto.ingredientIds?.length
          ? {
              ingredients: {
                create: dto.ingredientIds.map((ingredientId, idx) => ({
                  ingredientId,
                  position: idx,
                })),
              },
            }
          : {}),
      },
      include: {
        range: true,
        images: { orderBy: { position: 'asc' } },
        needs: { include: { need: true } },
        ingredients: {
          orderBy: { position: 'asc' },
          include: { ingredient: true },
        },
      },
    });

    return {
      ...serializeProductDetail(product),
      isActive: product.isActive,
      salesCount: product.salesCount,
      rangeId: product.rangeId,
    };
  }

  async updateProduct(id: string, dto: AdminUpdateProductDto) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Produit introuvable.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.needIds !== undefined) {
        await tx.productNeed.deleteMany({ where: { productId: id } });
        if (dto.needIds.length > 0) {
          await tx.productNeed.createMany({
            data: dto.needIds.map((needId) => ({ productId: id, needId })),
          });
        }
      }

      if (dto.ingredientIds !== undefined) {
        await tx.productIngredient.deleteMany({ where: { productId: id } });
        if (dto.ingredientIds.length > 0) {
          await tx.productIngredient.createMany({
            data: dto.ingredientIds.map((ingredientId, idx) => ({
              productId: id,
              ingredientId,
              position: idx,
            })),
          });
        }
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(dto.slug !== undefined ? { slug: dto.slug.trim() } : {}),
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.rangeId !== undefined ? { rangeId: dto.rangeId } : {}),
          ...(dto.subtitle !== undefined
            ? { subtitle: dto.subtitle.trim() }
            : {}),
          ...(dto.labelTagline !== undefined
            ? { labelTagline: dto.labelTagline.trim() }
            : {}),
          ...(dto.labelTarget !== undefined
            ? { labelTarget: dto.labelTarget.trim() }
            : {}),
          ...(dto.shortDescription !== undefined
            ? { shortDescription: dto.shortDescription.trim() }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.benefits !== undefined ? { benefits: dto.benefits } : {}),
          ...(dto.usage !== undefined ? { usage: dto.usage.trim() } : {}),
          ...(dto.highlights !== undefined
            ? { highlights: dto.highlights }
            : {}),
          ...(dto.priceCents !== undefined
            ? { priceCents: dto.priceCents }
            : {}),
          ...(dto.volumeMl !== undefined ? { volumeMl: dto.volumeMl } : {}),
          ...(dto.stock !== undefined ? { stock: dto.stock } : {}),
          ...(dto.isBestSeller !== undefined
            ? { isBestSeller: dto.isBestSeller }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: {
          range: true,
          images: { orderBy: { position: 'asc' } },
          needs: { include: { need: true } },
          ingredients: {
            orderBy: { position: 'asc' },
            include: { ingredient: true },
          },
        },
      });
    });

    return {
      ...serializeProductDetail(updated),
      isActive: updated.isActive,
      salesCount: updated.salesCount,
      rangeId: updated.rangeId,
    };
  }

  async deleteProduct(id: string) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Produit introuvable.');
    }
    await this.prisma.product.delete({ where: { id } });
    return { ok: true };
  }

  async addProductImage(productId: string, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Aucun fichier fourni.');
    }
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }

    const lastImg = await this.prisma.productImage.findFirst({
      where: { productId },
      orderBy: { position: 'desc' },
    });

    return this.prisma.productImage.create({
      data: {
        productId,
        url: `/uploads/products/${file.filename}`,
        alt: product.name,
        position: (lastImg?.position ?? -1) + 1,
      },
    });
  }

  async deleteProductImage(productId: string, imageId: string) {
    const img = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!img) {
      throw new NotFoundException('Image introuvable.');
    }
    await this.prisma.productImage.delete({ where: { id: imageId } });
    if (img.url.startsWith('/uploads/products/')) {
      const filePath = join(
        process.cwd(),
        img.url.replace(/^\/+/, ''),
      );
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    return { ok: true };
  }

  // Orders
  async listOrders(
    status?: string,
    q?: string,
    page = 1,
    limit = 20,
    includeUnpaid = false,
  ) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const skip = (safePage - 1) * safeLimit;

    const where: Prisma.OrderWhereInput = {};
    if (status && Object.values(OrderStatus).includes(status as OrderStatus)) {
      where.status = status as OrderStatus;
    }
    if (!includeUnpaid && status !== OrderStatus.PENDING_PAYMENT) {
      where.paymentStatus = { in: [PaymentStatus.PAID, PaymentStatus.REFUNDED] };
    }
    if (q && q.trim()) {
      const query = q.trim();
      where.OR = [
        { number: { contains: query, mode: 'insensitive' } },
        { email: { contains: query, mode: 'insensitive' } },
      ];
    }

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: safeLimit,
        include: { items: true },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: orders.map((o) => ({
        ...serializeOrderSummary(o),
        email: o.email,
        trackingNumber: o.trackingNumber,
      })),
      total,
      page: safePage,
      limit: safeLimit,
    };
  }

  async getOrder(number: string) {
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
    return serializeOrderDetail(order);
  }

  async updateOrderStatus(number: string, dto: AdminUpdateOrderStatusDto) {
    const order = await this.prisma.order.findUnique({
      where: { number: number.trim() },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const data: Prisma.OrderUpdateInput = {
        status: dto.status,
        ...(dto.trackingNumber !== undefined
          ? { trackingNumber: dto.trackingNumber.trim() || null }
          : {}),
        ...(dto.status === OrderStatus.SHIPPED && !order.shippedAt
          ? { shippedAt: now }
          : {}),
        ...(dto.status === OrderStatus.DELIVERED && !order.deliveredAt
          ? { deliveredAt: now }
          : {}),
        statusHistory: {
          create: {
            status: dto.status,
            note: dto.note?.trim() || null,
          },
        },
      };

      const saved = await tx.order.update({
        where: { id: order.id },
        data,
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });

      if (
        dto.status === OrderStatus.CANCELLED &&
        order.status !== OrderStatus.CANCELLED &&
        order.paymentStatus === PaymentStatus.PAID
      ) {
        for (const item of order.items) {
          if (item.productId) {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }

      return saved;
    });

    if (dto.status === OrderStatus.SHIPPED) {
      await this.mail.sendOrderShipped(updated, dto.note);
    } else if (dto.status === OrderStatus.DELIVERED) {
      await this.mail.sendOrderDelivered(updated);
    }

    return serializeOrderDetail(updated);
  }

  async refundOrder(number: string) {
    const order = await this.prisma.order.findUnique({
      where: { number: number.trim() },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }
    if (order.paymentStatus !== PaymentStatus.PAID) {
      throw new BadRequestException(
        'Seule une commande payée peut être remboursée.',
      );
    }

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

    const updated = await this.prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.REFUNDED,
          status: OrderStatus.CANCELLED,
          statusHistory: {
            create: {
              status: OrderStatus.CANCELLED,
              note: 'Commande remboursée par l\'administrateur',
            },
          },
        },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });

      if (order.status !== OrderStatus.CANCELLED) {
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

  // Reviews
  async listReviews(approved?: string) {
    const where: Prisma.ReviewWhereInput = {};
    if (approved === 'true') where.isApproved = true;
    if (approved === 'false') where.isApproved = false;

    return this.prisma.review.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        product: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async updateReview(id: string, dto: AdminUpdateReviewDto) {
    const existing = await this.prisma.review.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Avis introuvable.');
    }

    const updated = await this.prisma.review.update({
      where: { id },
      data: {
        ...(dto.isApproved !== undefined ? { isApproved: dto.isApproved } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
      },
    });

    await this.reviewsService.recalculateProductRating(existing.productId);
    return updated;
  }

  async deleteReview(id: string) {
    const existing = await this.prisma.review.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Avis introuvable.');
    }
    await this.prisma.review.delete({ where: { id } });
    await this.reviewsService.recalculateProductRating(existing.productId);
    return { ok: true };
  }

  // Messages
  async listMessages() {
    return this.prisma.contactMessage.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateMessage(id: string, dto: AdminUpdateMessageDto) {
    const existing = await this.prisma.contactMessage.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Message introuvable.');
    }
    return this.prisma.contactMessage.update({
      where: { id },
      data: { status: dto.status },
    });
  }

  // Newsletter
  async listNewsletter() {
    return this.prisma.newsletterSubscriber.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, createdAt: true },
    });
  }

  async exportNewsletterCsv() {
    const subs = await this.prisma.newsletterSubscriber.findMany({
      orderBy: { createdAt: 'desc' },
    });
    const header = 'email,subscribedAt';
    const rows = subs.map(
      (s) => `"${s.email.replace(/"/g, '""')}","${s.createdAt.toISOString()}"`,
    );
    return [header, ...rows].join('\n');
  }

  // Articles
  async listArticles() {
    return this.prisma.article.findMany({
      orderBy: { publishedAt: 'desc' },
      include: { category: true },
    });
  }

  async createArticle(dto: AdminCreateArticleDto) {
    return this.prisma.article.create({
      data: {
        slug: dto.slug.trim(),
        title: dto.title.trim(),
        subtitle: dto.subtitle.trim(),
        categoryId: dto.categoryId,
        heroImage: dto.heroImage.trim(),
        coverImage: dto.coverImage.trim(),
        excerpt: dto.excerpt.trim(),
        content: dto.content,
        isPublished: dto.isPublished ?? true,
      },
      include: { category: true },
    });
  }

  async updateArticle(id: string, dto: AdminUpdateArticleDto) {
    const existing = await this.prisma.article.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Article introuvable.');
    }
    return this.prisma.article.update({
      where: { id },
      data: {
        ...(dto.slug !== undefined ? { slug: dto.slug.trim() } : {}),
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.subtitle !== undefined
          ? { subtitle: dto.subtitle.trim() }
          : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.heroImage !== undefined
          ? { heroImage: dto.heroImage.trim() }
          : {}),
        ...(dto.coverImage !== undefined
          ? { coverImage: dto.coverImage.trim() }
          : {}),
        ...(dto.excerpt !== undefined ? { excerpt: dto.excerpt.trim() } : {}),
        ...(dto.content !== undefined ? { content: dto.content } : {}),
        ...(dto.isPublished !== undefined
          ? { isPublished: dto.isPublished }
          : {}),
      },
      include: { category: true },
    });
  }

  async deleteArticle(id: string) {
    await this.prisma.article.delete({ where: { id } });
    return { ok: true };
  }

  // FAQ
  async listFaq() {
    return this.prisma.faqItem.findMany({ orderBy: { position: 'asc' } });
  }

  async createFaq(dto: AdminCreateFaqDto) {
    return this.prisma.faqItem.create({
      data: {
        question: dto.question.trim(),
        answer: dto.answer.trim(),
        category: dto.category.trim(),
        position: dto.position ?? 0,
        showOnContact: dto.showOnContact ?? false,
      },
    });
  }

  async updateFaq(id: string, dto: AdminUpdateFaqDto) {
    return this.prisma.faqItem.update({
      where: { id },
      data: {
        ...(dto.question !== undefined
          ? { question: dto.question.trim() }
          : {}),
        ...(dto.answer !== undefined ? { answer: dto.answer.trim() } : {}),
        ...(dto.category !== undefined
          ? { category: dto.category.trim() }
          : {}),
        ...(dto.position !== undefined ? { position: dto.position } : {}),
        ...(dto.showOnContact !== undefined
          ? { showOnContact: dto.showOnContact }
          : {}),
      },
    });
  }

  async deleteFaq(id: string) {
    await this.prisma.faqItem.delete({ where: { id } });
    return { ok: true };
  }

  // Promos
  async listPromos() {
    return this.prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createPromo(dto: AdminCreatePromoDto) {
    return this.prisma.promoCode.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        description: dto.description?.trim() || null,
        type: dto.type,
        value: dto.value,
        minSubtotalCents: dto.minSubtotalCents ?? 0,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        maxUses: dto.maxUses ?? null,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updatePromo(id: string, dto: AdminUpdatePromoDto) {
    return this.prisma.promoCode.update({
      where: { id },
      data: {
        ...(dto.code !== undefined
          ? { code: dto.code.trim().toUpperCase() }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description ? dto.description.trim() : null }
          : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.value !== undefined ? { value: dto.value } : {}),
        ...(dto.minSubtotalCents !== undefined
          ? { minSubtotalCents: dto.minSubtotalCents }
          : {}),
        ...(dto.startsAt !== undefined
          ? { startsAt: dto.startsAt ? new Date(dto.startsAt) : null }
          : {}),
        ...(dto.endsAt !== undefined
          ? { endsAt: dto.endsAt ? new Date(dto.endsAt) : null }
          : {}),
        ...(dto.maxUses !== undefined ? { maxUses: dto.maxUses } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async deletePromo(id: string) {
    await this.prisma.promoCode.delete({ where: { id } });
    return { ok: true };
  }

  // Pages
  async listPages() {
    return this.prisma.page.findMany({ orderBy: { slug: 'asc' } });
  }

  async upsertPage(slug: string, dto: AdminUpdatePageDto) {
    return this.prisma.page.upsert({
      where: { slug },
      update: { title: dto.title.trim(), content: dto.content },
      create: { slug, title: dto.title.trim(), content: dto.content },
    });
  }

  // Settings
  async getSettings() {
    return this.prisma.storeSettings.findUnique({ where: { id: 1 } });
  }

  async updateSettings(dto: AdminUpdateSettingsDto) {
    return this.prisma.storeSettings.update({
      where: { id: 1 },
      data: {
        ...(dto.freeShippingThresholdCents !== undefined
          ? { freeShippingThresholdCents: dto.freeShippingThresholdCents }
          : {}),
        ...(dto.codFeeCents !== undefined
          ? { codFeeCents: dto.codFeeCents }
          : {}),
        ...(dto.contactEmail !== undefined
          ? { contactEmail: dto.contactEmail.trim() }
          : {}),
        ...(dto.contactPhone !== undefined
          ? { contactPhone: dto.contactPhone.trim() }
          : {}),
        ...(dto.contactHours !== undefined
          ? { contactHours: dto.contactHours.trim() }
          : {}),
        ...(dto.contactAddress !== undefined
          ? { contactAddress: dto.contactAddress.trim() }
          : {}),
        ...(dto.bannerLeftText !== undefined
          ? { bannerLeftText: dto.bannerLeftText.trim() }
          : {}),
        ...(dto.bannerRightText !== undefined
          ? { bannerRightText: dto.bannerRightText.trim() }
          : {}),
        ...(dto.socialLinks !== undefined
          ? { socialLinks: dto.socialLinks }
          : {}),
      },
    });
  }
}
