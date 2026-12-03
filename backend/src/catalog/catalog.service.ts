import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  serializeProductCard,
  serializeProductDetail,
} from '../common/utils/serializers';
import { PrismaService } from '../prisma/prisma.service';
import { GetProductsQueryDto } from './dto/catalog.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async getRanges(includeProducts = false) {
    const ranges = await this.prisma.range.findMany({
      orderBy: { position: 'asc' },
      include: includeProducts
        ? {
            products: {
              where: { isActive: true },
              orderBy: [{ isBestSeller: 'desc' }, { salesCount: 'desc' }],
              include: {
                range: true,
                images: { orderBy: { position: 'asc' }, take: 1 },
              },
            },
          }
        : undefined,
    });

    return ranges.map((r: any) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      subtitle: r.subtitle,
      tagline: r.tagline,
      theme: r.theme,
      position: r.position,
      ...(includeProducts
        ? {
            products: (r.products ?? []).map((p: any) =>
              serializeProductCard({ ...p, range: r }),
            ),
          }
        : {}),
    }));
  }

  async getNeeds() {
    return this.prisma.need.findMany({
      orderBy: { position: 'asc' },
    });
  }

  async getFacets() {
    const [ranges, needs, priceAgg] = await Promise.all([
      this.prisma.range.findMany({
        orderBy: { position: 'asc' },
        include: {
          _count: {
            select: { products: { where: { isActive: true } } },
          },
        },
      }),
      this.prisma.need.findMany({
        orderBy: { position: 'asc' },
        include: {
          _count: {
            select: {
              products: { where: { product: { isActive: true } } },
            },
          },
        },
      }),
      this.prisma.product.aggregate({
        where: { isActive: true },
        _min: { priceCents: true },
        _max: { priceCents: true },
      }),
    ]);

    return {
      ranges: ranges.map((r) => ({
        slug: r.slug,
        name: r.name,
        count: r._count.products,
      })),
      needs: needs.map((n) => ({
        slug: n.slug,
        name: n.name,
        count: n._count.products,
      })),
      price: {
        min: priceAgg._min.priceCents ?? 0,
        max: priceAgg._max.priceCents ?? 0,
      },
    };
  }

  async getProducts(query: GetProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      isActive: true,
    };

    if (query.range) {
      const rangeSlugs = query.range
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (rangeSlugs.length === 1) {
        where.range = { slug: rangeSlugs[0] };
      } else if (rangeSlugs.length > 1) {
        where.range = { slug: { in: rangeSlugs } };
      }
    }

    if (query.needs) {
      const needSlugs = query.needs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (needSlugs.length > 0) {
        where.needs = {
          some: {
            need: {
              slug: { in: needSlugs },
            },
          },
        };
      }
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.priceCents = {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      };
    }

    if (query.bestSeller === 'true') {
      where.isBestSeller = true;
    }

    if (query.q && query.q.trim()) {
      const q = query.q.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { subtitle: { contains: q, mode: 'insensitive' } },
        { shortDescription: { contains: q, mode: 'insensitive' } },
      ];
    }

    let orderBy:
      | Prisma.ProductOrderByWithRelationInput
      | Prisma.ProductOrderByWithRelationInput[];
    switch (query.sort) {
      case 'price_asc':
        orderBy = { priceCents: 'asc' };
        break;
      case 'price_desc':
        orderBy = { priceCents: 'desc' };
        break;
      case 'newest':
        orderBy = { createdAt: 'desc' };
        break;
      case 'rating':
        orderBy = [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }];
        break;
      case 'popularity':
      default:
        orderBy = [{ isBestSeller: 'desc' }, { salesCount: 'desc' }];
        break;
    }

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          range: true,
          images: { orderBy: { position: 'asc' }, take: 1 },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: products.map(serializeProductCard),
      total,
      page,
      limit,
    };
  }

  async getProductBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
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

    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }

    return serializeProductDetail(product);
  }

  async getRelatedProducts(slug: string) {
    const current = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: { id: true, rangeId: true },
    });

    if (!current) {
      throw new NotFoundException('Produit introuvable.');
    }

    const sameRange = await this.prisma.product.findMany({
      where: {
        isActive: true,
        id: { not: current.id },
        rangeId: current.rangeId,
      },
      orderBy: { salesCount: 'desc' },
      take: 4,
      include: {
        range: true,
        images: { orderBy: { position: 'asc' }, take: 1 },
      },
    });

    if (sameRange.length >= 4) {
      return sameRange.slice(0, 4).map(serializeProductCard);
    }

    const excludeIds = [current.id, ...sameRange.map((p) => p.id)];
    const others = await this.prisma.product.findMany({
      where: {
        isActive: true,
        id: { notIn: excludeIds },
      },
      orderBy: [{ isBestSeller: 'desc' }, { salesCount: 'desc' }],
      take: 4 - sameRange.length,
      include: {
        range: true,
        images: { orderBy: { position: 'asc' }, take: 1 },
      },
    });

    return [...sameRange, ...others].map(serializeProductCard);
  }
}
