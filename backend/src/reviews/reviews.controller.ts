import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CreateReviewDto, GetReviewsQueryDto } from './dto/review.dto';
import { ReviewsService } from './reviews.service';

@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('products/:slug/reviews')
  getProductReviews(
    @Param('slug') slug: string,
    @Query() query: GetReviewsQueryDto,
  ) {
    return this.reviewsService.getProductReviews(slug, query);
  }

  @Post('products/:slug/reviews')
  @UseGuards(JwtAuthGuard)
  createProductReview(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.createProductReview(slug, user, dto);
  }

  @Get('reviews/featured')
  getFeaturedReviews() {
    return this.reviewsService.getFeaturedReviews();
  }
}
