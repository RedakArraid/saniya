import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, PaymentStatus } from '@prisma/client';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto, GetReviewsQueryDto } from './dto/review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async recalculateProductRating(productId: string) {
    const agg = await this.prisma.review.aggregate({
      where: { productId, isApproved: true },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await this.prisma.product.update({
      where: { id: productId },
      data: {
        ratingAvg: Number((agg._avg.rating ?? 5).toFixed(1)),
        ratingCount: agg._count.rating,
      },
    });
  }

  async getProductReviews(slug: string, query: GetReviewsQueryDto) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where = { productId: product.id, isApproved: true };
    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          authorName: true,
          authorAvatar: true,
          rating: true,
          comment: true,
          isVerifiedPurchase: true,
          createdAt: true,
        },
      }),
      this.prisma.review.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async createProductReview(
    slug: string,
    user: AuthUser,
    dto: CreateReviewDto,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }

    const existing = await this.prisma.review.findFirst({
      where: { productId: product.id, userId: user.id },
    });
    if (existing) {
      throw new ConflictException(
        'Vous avez déjà publié un avis pour ce produit.',
      );
    }

    const verifiedOrder = await this.prisma.order.findFirst({
      where: {
        userId: user.id,
        OR: [
          { status: OrderStatus.DELIVERED },
          { paymentStatus: PaymentStatus.PAID },
        ],
        items: {
          some: { productId: product.id },
        },
      },
      select: { id: true },
    });

    const initial = user.lastName
      ? `${user.lastName.trim().charAt(0).toUpperCase()}.`
      : '';
    const authorName = `${user.firstName.trim()} ${initial}`.trim();

    const review = await this.prisma.review.create({
      data: {
        productId: product.id,
        userId: user.id,
        authorName,
        rating: dto.rating,
        comment: dto.comment.trim(),
        isVerifiedPurchase: Boolean(verifiedOrder),
        isApproved: true,
      },
      select: {
        id: true,
        authorName: true,
        authorAvatar: true,
        rating: true,
        comment: true,
        isVerifiedPurchase: true,
        createdAt: true,
      },
    });

    await this.recalculateProductRating(product.id);
    return review;
  }

  async getFeaturedReviews() {
    const reviews = await this.prisma.review.findMany({
      where: { isFeatured: true, isApproved: true },
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: {
        product: {
          select: { name: true, slug: true },
        },
      },
    });

    return reviews.map((r) => ({
      id: r.id,
      authorName: r.authorName,
      rating: r.rating,
      comment: r.comment,
      productName: r.product.name,
      productSlug: r.product.slug,
    }));
  }
}
