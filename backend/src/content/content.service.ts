import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { formatPromoLabel, resolvePaymentMode } from '../common/utils/format';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getPublicSettings() {
    const now = new Date();
    const [settings, bannerPromos] = await Promise.all([
      this.prisma.storeSettings.findUnique({
        where: { id: 1 },
      }),
      this.prisma.promoCode.findMany({
        where: {
          isActive: true,
          showBanner: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
          ],
        },
        orderBy: { createdAt: 'desc' },
        include: {
          range: { select: { slug: true, name: true } },
        },
      }),
    ]);

    const activeOffers = bannerPromos
      .filter((p) => p.maxUses === null || p.usedCount < p.maxUses)
      .map((p) => ({
        id: p.id,
        code: p.code,
        description: p.description ?? null,
        type: p.type,
        value: p.value,
        buyQuantity: p.buyQuantity ?? null,
        getQuantity: p.getQuantity ?? null,
        scope: p.scope,
        rangeSlug: p.range?.slug ?? null,
        rangeName: p.range?.name ?? null,
        productIds: p.productIds ?? [],
        isAutoApply: p.isAutoApply,
        label: formatPromoLabel(p),
      }));

    const paymentMode = resolvePaymentMode(this.config);

    return {
      paymentMode,
      stripePublishableKey:
        this.config.get<string>('STRIPE_PUBLISHABLE_KEY')?.trim() || null,
      paypalEnabled: Boolean(
        this.config.get<string>('PAYPAL_CLIENT_ID') &&
          this.config.get<string>('PAYPAL_CLIENT_SECRET'),
      ),
      googleEnabled: Boolean(
        this.config.get<string>('GOOGLE_CLIENT_ID') &&
          this.config.get<string>('GOOGLE_CLIENT_SECRET'),
      ),
      facebookEnabled: Boolean(
        this.config.get<string>('FACEBOOK_APP_ID') &&
          this.config.get<string>('FACEBOOK_APP_SECRET'),
      ),
      freeShippingThresholdCents: settings?.freeShippingThresholdCents ?? 5900,
      codFeeCents: settings?.codFeeCents ?? 190,
      lowStockThreshold: settings?.lowStockThreshold ?? 5,
      contactEmail: settings?.contactEmail ?? 'contact@saniyabeauty.com',
      contactPhone: settings?.contactPhone ?? '+33 7 82 46 02 61',
      contactHours:
        settings?.contactHours ?? 'Du lundi au vendredi, de 9h à 18h',
      contactAddress:
        settings?.contactAddress ?? 'Saniya Beauty\nFrance',
      bannerLeftText:
        settings?.bannerLeftText ??
        "Livraison offerte dès 59 € d'achat en France",
      bannerRightText:
        settings?.bannerRightText ??
        'Soins naturels | Beurres végétaux purs',
      socialLinks: settings?.socialLinks ?? {},
      activeOffers,
    };
  }

  async getArticleCategories() {
    return this.prisma.articleCategory.findMany({
      orderBy: { position: 'asc' },
      select: { id: true, slug: true, name: true },
    });
  }

  async getArticles(category?: string, page = 1, limit = 12) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));
    const skip = (safePage - 1) * safeLimit;

    const where: Prisma.ArticleWhereInput = {
      isPublished: true,
      ...(category?.trim()
        ? { category: { slug: category.trim() } }
        : {}),
    };

    const [articles, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        skip,
        take: safeLimit,
        include: {
          category: { select: { id: true, slug: true, name: true } },
        },
      }),
      this.prisma.article.count({ where }),
    ]);

    return {
      items: articles.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        subtitle: a.subtitle,
        excerpt: a.excerpt,
        heroImage: a.heroImage,
        coverImage: a.coverImage,
        publishedAt: a.publishedAt,
        category: a.category,
      })),
      total,
      page: safePage,
      limit: safeLimit,
    };
  }

  async getArticleBySlug(slug: string) {
    const article = await this.prisma.article.findFirst({
      where: { slug, isPublished: true },
      include: {
        category: { select: { id: true, slug: true, name: true } },
      },
    });
    if (!article) {
      throw new NotFoundException('Article introuvable.');
    }
    return article;
  }

  async getFaq(contactOnly = false) {
    return this.prisma.faqItem.findMany({
      where: contactOnly ? { showOnContact: true } : undefined,
      orderBy: { position: 'asc' },
    });
  }

  async getPageBySlug(slug: string) {
    const page = await this.prisma.page.findUnique({
      where: { slug },
      select: {
        slug: true,
        title: true,
        content: true,
        updatedAt: true,
      },
    });
    if (!page) {
      throw new NotFoundException('Page introuvable.');
    }
    return page;
  }
}
