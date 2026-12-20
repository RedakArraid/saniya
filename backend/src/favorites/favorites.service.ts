import { Injectable, NotFoundException } from '@nestjs/common';
import { serializeProductCard } from '../common/utils/serializers';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    const [favs, settings] = await Promise.all([
      this.prisma.favorite.findMany({
        where: {
          userId,
          product: { isActive: true },
        },
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            include: {
              range: true,
              images: { orderBy: { position: 'asc' }, take: 1 },
              variants: { where: { isActive: true }, orderBy: { position: 'asc' } },
            },
          },
        },
      }),
      this.prisma.storeSettings.findUnique({
        where: { id: 1 },
        select: { lowStockThreshold: true },
      }),
    ]);
    const defaultThreshold = settings?.lowStockThreshold ?? 5;
    return favs.map((f) => serializeProductCard(f.product, defaultThreshold));
  }

  async add(userId: string, productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, isActive: true },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }

    await this.prisma.favorite.upsert({
      where: { userId_productId: { userId, productId } },
      update: {},
      create: { userId, productId },
    });
    return { ok: true };
  }

  async remove(userId: string, productId: string) {
    await this.prisma.favorite.deleteMany({
      where: { userId, productId },
    });
    return { ok: true };
  }

  async merge(userId: string, productIds: string[]) {
    if (productIds.length > 0) {
      const validProducts = await this.prisma.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        select: { id: true },
      });

      for (const p of validProducts) {
        await this.prisma.favorite.upsert({
          where: { userId_productId: { userId, productId: p.id } },
          update: {},
          create: { userId, productId: p.id },
        });
      }
    }
    return this.list(userId);
  }
}
