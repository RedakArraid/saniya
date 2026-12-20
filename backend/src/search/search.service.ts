import { Injectable } from '@nestjs/common';
import { serializeProductCard } from '../common/utils/serializers';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(q?: string) {
    const query = (q || '').trim();
    if (!query) {
      return { products: [], articles: [] };
    }

    const [products, articles, settings] = await Promise.all([
      this.prisma.product.findMany({
        where: {
          isActive: true,
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { subtitle: { contains: query, mode: 'insensitive' } },
            { shortDescription: { contains: query, mode: 'insensitive' } },
          ],
        },
        orderBy: [{ isBestSeller: 'desc' }, { salesCount: 'desc' }],
        take: 8,
        include: {
          range: true,
          images: { orderBy: { position: 'asc' }, take: 1 },
          variants: { where: { isActive: true }, orderBy: { position: 'asc' } },
        },
      }),
      this.prisma.article.findMany({
        where: {
          isPublished: true,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { subtitle: { contains: query, mode: 'insensitive' } },
            { excerpt: { contains: query, mode: 'insensitive' } },
          ],
        },
        orderBy: { publishedAt: 'desc' },
        take: 6,
        include: {
          category: { select: { id: true, slug: true, name: true } },
        },
      }),
      this.prisma.storeSettings.findUnique({
        where: { id: 1 },
        select: { lowStockThreshold: true },
      }),
    ]);

    const defaultThreshold = settings?.lowStockThreshold ?? 5;

    return {
      products: products.map((p) => serializeProductCard(p, defaultThreshold)),
      articles: articles.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        subtitle: a.subtitle,
        excerpt: a.excerpt,
        coverImage: a.coverImage,
        heroImage: a.heroImage,
        publishedAt: a.publishedAt,
        category: a.category,
      })),
    };
  }
}
