import { Controller, Get, Param, Query } from '@nestjs/common';
import { ContentService } from './content.service';

@Controller()
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Get('settings/public')
  getPublicSettings() {
    return this.contentService.getPublicSettings();
  }

  @Get('article-categories')
  getArticleCategories() {
    return this.contentService.getArticleCategories();
  }

  @Get('articles')
  getArticles(
    @Query('category') category?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.contentService.getArticles(
      category,
      page ? Number(page) : 1,
      limit ? Number(limit) : 12,
    );
  }

  @Get('articles/:slug')
  getArticle(@Param('slug') slug: string) {
    return this.contentService.getArticleBySlug(slug);
  }

  @Get('faq')
  getFaq(@Query('contact') contact?: string) {
    return this.contentService.getFaq(contact === 'true');
  }

  @Get('pages/:slug')
  getPage(@Param('slug') slug: string) {
    return this.contentService.getPageBySlug(slug);
  }
}
