import { Controller, Get, Param, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { GetProductsQueryDto } from './dto/catalog.dto';

@Controller()
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('ranges')
  getRanges(@Query('includeProducts') includeProducts?: string) {
    return this.catalogService.getRanges(includeProducts === 'true');
  }

  @Get('needs')
  getNeeds() {
    return this.catalogService.getNeeds();
  }

  @Get('catalog/facets')
  getFacets() {
    return this.catalogService.getFacets();
  }

  @Get('products')
  getProducts(@Query() query: GetProductsQueryDto) {
    return this.catalogService.getProducts(query);
  }

  @Get('products/:slug')
  getProduct(@Param('slug') slug: string) {
    return this.catalogService.getProductBySlug(slug);
  }

  @Get('products/:slug/related')
  getRelated(@Param('slug') slug: string) {
    return this.catalogService.getRelatedProducts(slug);
  }
}
