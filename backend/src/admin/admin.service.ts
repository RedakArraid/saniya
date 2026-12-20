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

  private async getDefaultLowStockThreshold(): Promise<number> {
    const settings = await this.prisma.storeSettings.findUnique({
      where: { id: 1 },
      select: { lowStockThreshold: true },
    });
    return settings?.lowStockThreshold ?? 5;
  }

  private async notifyPendingRestockForProduct(product: {
    id: string;
    name: string;
    slug: string;
    priceCents: number;
    volumeMl: number;
  }): Promise<number> {
    const pending = await this.prisma.restockRequest.findMany({
      where: { productId: product.id, notifiedAt: null },
    });
    if (pending.length === 0) return 0;

    for (const req of pending) {
      await this.mail.sendRestockNotification(req.email, req.customerName, product);
    }

    await this.prisma.restockRequest.updateMany({
      where: { id: { in: pending.map((r) => r.id) } },
      data: { notifiedAt: new Date() },
    });

    return pending.length;
  }

  async getStats() {
    const [
      defaultLowStockThreshold,
      revenueAgg,
      ordersCount,
      customersCount,
      pendingMessagesCount,
      pendingRestockRequestsCount,
      activeProducts,
      topProducts,
      recentOrders,
    ] = await Promise.all([
      this.getDefaultLowStockThreshold(),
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
      this.prisma.restockRequest.count({
        where: { notifiedAt: null },
      }),
      this.prisma.product.findMany({
        where: { isActive: true, isComingSoon: false },
        orderBy: { stock: 'asc' },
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

    const lowStockProducts = activeProducts
      .filter((p) => p.stock <= (p.lowStockThreshold ?? defaultLowStockThreshold))
      .slice(0, 20);

    const revenueCents = revenueAgg._sum.totalCents ?? 0;
    const averageOrderCents =
      ordersCount > 0 ? Math.round(revenueCents / ordersCount) : 0;

    return {
      revenueCents,
      ordersCount,
      averageOrderCents,
      customersCount,
      pendingMessagesCount,
      pendingRestockRequestsCount,
      defaultLowStockThreshold,
      lowStockProducts: lowStockProducts.map((p) =>
        serializeProductCard(p, defaultLowStockThreshold),
      ),
      topProducts: topProducts.map((p) => ({
        ...serializeProductCard(p, defaultLowStockThreshold),
        productId: p.id,
        salesCount: p.salesCount,
        revenueCents: p.priceCents * p.salesCount,
      })),
      recentOrders: recentOrders.map(serializeOrderSummary),
    };
  }

  // Products
  async listProducts() {
    const [products, defaultThreshold, pendingCounts] = await Promise.all([
      this.prisma.product.findMany({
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
      }),
      this.getDefaultLowStockThreshold(),
      this.prisma.restockRequest.groupBy({
        by: ['productId'],
        where: { notifiedAt: null },
        _count: { _all: true },
      }),
    ]);

    const pendingMap = new Map<string, number>();
    for (const row of pendingCounts) {
      pendingMap.set(row.productId, row._count._all);
    }

    return products.map((p) => ({
      ...serializeProductDetail(p, defaultThreshold),
      isActive: p.isActive,
      salesCount: p.salesCount,
      rangeId: p.rangeId,
      pendingRestockCount: pendingMap.get(p.id) ?? 0,
    }));
  }

  async createProduct(dto: AdminCreateProductDto) {
    const [product, defaultThreshold] = await Promise.all([
      this.prisma.product.create({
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
          lowStockThreshold: dto.lowStockThreshold ?? null,
          isComingSoon: dto.isComingSoon ?? false,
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
      }),
      this.getDefaultLowStockThreshold(),
    ]);

    return {
      ...serializeProductDetail(product, defaultThreshold),
      isActive: product.isActive,
      salesCount: product.salesCount,
      rangeId: product.rangeId,
      pendingRestockCount: 0,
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
          ...(dto.lowStockThreshold !== undefined
            ? { lowStockThreshold: dto.lowStockThreshold }
            : {}),
          ...(dto.isComingSoon !== undefined
            ? { isComingSoon: dto.isComingSoon }
            : {}),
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

    const wasUnavailable = existing.stock <= 0 || existing.isComingSoon;
    const isNowAvailable =
      updated.isActive && !updated.isComingSoon && updated.stock > 0;

    let notifiedCount = 0;
    if (
      wasUnavailable &&
      isNowAvailable &&
      dto.notifyRestockSubscribers !== false
    ) {
      notifiedCount = await this.notifyPendingRestockForProduct(updated);
    }

    const [defaultThreshold, pendingRestockCount] = await Promise.all([
      this.getDefaultLowStockThreshold(),
      this.prisma.restockRequest.count({
        where: { productId: updated.id, notifiedAt: null },
      }),
    ]);

    return {
      ...serializeProductDetail(updated, defaultThreshold),
      isActive: updated.isActive,
      salesCount: updated.salesCount,
      rangeId: updated.rangeId,
      pendingRestockCount,
      notifiedCount,
    };
  }

  // Restock requests & alerts
  async listRestockRequests() {
    const [defaultLowStockThreshold, allProducts, requests] = await Promise.all([
      this.getDefaultLowStockThreshold(),
      this.prisma.product.findMany({
        orderBy: { name: 'asc' },
        include: {
          range: true,
          images: { orderBy: { position: 'asc' }, take: 1 },
        },
      }),
      this.prisma.restockRequest.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            include: {
              images: { orderBy: { position: 'asc' }, take: 1 },
            },
          },
        },
      }),
    ]);

    const statsByProduct = new Map<
      string,
      { pendingCount: number; notifiedCount: number; totalCount: number; lastRequestAt: Date | null }
    >();

    for (const r of requests) {
      const entry = statsByProduct.get(r.productId) ?? {
        pendingCount: 0,
        notifiedCount: 0,
        totalCount: 0,
        lastRequestAt: null,
      };
      entry.totalCount += 1;
      if (r.notifiedAt) {
        entry.notifiedCount += 1;
      } else {
        entry.pendingCount += 1;
      }
      if (!entry.lastRequestAt || r.createdAt > entry.lastRequestAt) {
        entry.lastRequestAt = r.createdAt;
      }
      statsByProduct.set(r.productId, entry);
    }

    const lowStockProducts = allProducts
      .filter(
        (p) =>
          p.isActive &&
          !p.isComingSoon &&
          p.stock <= (p.lowStockThreshold ?? defaultLowStockThreshold),
      )
      .sort((a, b) => a.stock - b.stock)
      .map((p) => ({
        ...serializeProductCard(p, defaultLowStockThreshold),
        pendingRestockCount: statsByProduct.get(p.id)?.pendingCount ?? 0,
      }));

    const productsSummary = allProducts
      .filter(
        (p) =>
          (statsByProduct.get(p.id)?.totalCount ?? 0) > 0 ||
          p.stock <= 0 ||
          p.isComingSoon,
      )
      .map((p) => {
        const counts = statsByProduct.get(p.id) ?? {
          pendingCount: 0,
          notifiedCount: 0,
          totalCount: 0,
          lastRequestAt: null,
        };
        const effectiveThreshold = p.lowStockThreshold ?? defaultLowStockThreshold;
        return {
          id: p.id,
          slug: p.slug,
          name: p.name,
          imageUrl: p.images[0]?.url ?? '/images/placeholder.png',
          stock: p.stock,
          isComingSoon: p.isComingSoon,
          isActive: p.isActive,
          lowStockThreshold: effectiveThreshold,
          customLowStockThreshold: p.lowStockThreshold ?? null,
          pendingCount: counts.pendingCount,
          notifiedCount: counts.notifiedCount,
          totalCount: counts.totalCount,
          lastRequestAt: counts.lastRequestAt,
        };
      })
      .sort((a, b) => b.pendingCount - a.pendingCount || a.name.localeCompare(b.name));

    return {
      defaultLowStockThreshold,
      lowStockProducts,
      productsSummary,
      requests: requests.map((r) => ({
        id: r.id,
        productId: r.productId,
        email: r.email,
        customerName: r.customerName,
        notifiedAt: r.notifiedAt,
        createdAt: r.createdAt,
        product: {
          id: r.product.id,
          slug: r.product.slug,
          name: r.product.name,
          imageUrl: r.product.images[0]?.url ?? '/images/placeholder.png',
          stock: r.product.stock,
          isComingSoon: r.product.isComingSoon,
          isActive: r.product.isActive,
        },
      })),
    };
  }

  async notifyProductRestock(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }
    if (!product.isActive || product.isComingSoon || product.stock <= 0) {
      throw new BadRequestException(
        'Le produit doit être actif, en stock (> 0) et ne plus être marqué « Bientôt disponible » pour prévenir les clients.',
      );
    }
    const notifiedCount = await this.notifyPendingRestockForProduct(product);
    return { ok: true, notifiedCount };
  }

  async deleteRestockRequest(id: string) {
    const existing = await this.prisma.restockRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Demande introuvable.');
    }
    await this.prisma.restockRequest.delete({ where: { id } });
    return { ok: true };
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
        ...(dto.lowStockThreshold !== undefined
          ? { lowStockThreshold: dto.lowStockThreshold }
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
