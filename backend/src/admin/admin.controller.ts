import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import * as crypto from 'crypto';
import { Response } from 'express';
import * as fs from 'fs';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';
import {
  AdminCreateArticleDto,
  AdminCreateCampaignDto,
  AdminCreateFaqDto,
  AdminCreateProductDto,
  AdminCreatePromoDto,
  AdminTestCampaignDto,
  AdminUpdateArticleDto,
  AdminUpdateCampaignDto,
  AdminUpdateFaqDto,
  AdminUpdateMessageDto,
  AdminUpdateOrderStatusDto,
  AdminUpdatePageDto,
  AdminUpdateProductDto,
  AdminUpdatePromoDto,
  AdminUpdateReviewDto,
  AdminUpdateSettingsDto,
} from './dto/admin.dto';

const uploadProductsDir = join(process.cwd(), 'uploads', 'products');

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  // Products
  @Get('products')
  listProducts() {
    return this.adminService.listProducts();
  }

  @Post('products')
  createProduct(@Body() dto: AdminCreateProductDto) {
    return this.adminService.createProduct(dto);
  }

  @Patch('products/:id')
  updateProduct(@Param('id') id: string, @Body() dto: AdminUpdateProductDto) {
    return this.adminService.updateProduct(id, dto);
  }

  @Delete('products/:id')
  deleteProduct(@Param('id') id: string) {
    return this.adminService.deleteProduct(id);
  }

  @Post('products/:id/images')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          fs.mkdirSync(uploadProductsDir, { recursive: true });
          cb(null, uploadProductsDir);
        },
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname || '').toLowerCase() || '.png';
          const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
          cb(null, name);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.mimetype)) {
          return cb(
            new BadRequestException('Format d\'image non supporté (JPG, PNG, WebP).'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  addProductImage(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.adminService.addProductImage(id, file);
  }

  @Delete('products/:id/images/:imageId')
  deleteProductImage(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
  ) {
    return this.adminService.deleteProductImage(id, imageId);
  }

  // Restock requests & alerts
  @Get('restock-requests')
  listRestockRequests() {
    return this.adminService.listRestockRequests();
  }

  @Post('products/:id/notify-restock')
  @HttpCode(HttpStatus.OK)
  notifyProductRestock(@Param('id') id: string) {
    return this.adminService.notifyProductRestock(id);
  }

  @Delete('restock-requests/:id')
  deleteRestockRequest(@Param('id') id: string) {
    return this.adminService.deleteRestockRequest(id);
  }

  // Orders
  @Get('orders')
  listOrders(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('includeUnpaid') includeUnpaid?: string,
  ) {
    return this.adminService.listOrders(
      status,
      q,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      includeUnpaid === 'true',
    );
  }

  @Get('orders/:number')
  getOrder(@Param('number') number: string) {
    return this.adminService.getOrder(number);
  }

  @Patch('orders/:number/status')
  updateOrderStatus(
    @Param('number') number: string,
    @Body() dto: AdminUpdateOrderStatusDto,
  ) {
    return this.adminService.updateOrderStatus(number, dto);
  }

  @Post('orders/:number/refund')
  @HttpCode(HttpStatus.OK)
  refundOrder(@Param('number') number: string) {
    return this.adminService.refundOrder(number);
  }

  // Reviews
  @Get('reviews')
  listReviews(@Query('approved') approved?: string) {
    return this.adminService.listReviews(approved);
  }

  @Patch('reviews/:id')
  updateReview(@Param('id') id: string, @Body() dto: AdminUpdateReviewDto) {
    return this.adminService.updateReview(id, dto);
  }

  @Delete('reviews/:id')
  deleteReview(@Param('id') id: string) {
    return this.adminService.deleteReview(id);
  }

  // Messages
  @Get('messages')
  listMessages() {
    return this.adminService.listMessages();
  }

  @Patch('messages/:id')
  updateMessage(@Param('id') id: string, @Body() dto: AdminUpdateMessageDto) {
    return this.adminService.updateMessage(id, dto);
  }

  // Newsletter
  @Get('newsletter')
  listNewsletter() {
    return this.adminService.listNewsletter();
  }

  @Get('newsletter/export')
  async exportNewsletter(@Res() res: Response) {
    const csv = await this.adminService.exportNewsletterCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="newsletter-saniya.csv"',
    );
    res.send(csv);
  }

  // Articles
  @Get('articles')
  listArticles() {
    return this.adminService.listArticles();
  }

  @Post('articles')
  createArticle(@Body() dto: AdminCreateArticleDto) {
    return this.adminService.createArticle(dto);
  }

  @Patch('articles/:id')
  updateArticle(@Param('id') id: string, @Body() dto: AdminUpdateArticleDto) {
    return this.adminService.updateArticle(id, dto);
  }

  @Delete('articles/:id')
  deleteArticle(@Param('id') id: string) {
    return this.adminService.deleteArticle(id);
  }

  // FAQ
  @Get('faq')
  listFaq() {
    return this.adminService.listFaq();
  }

  @Post('faq')
  createFaq(@Body() dto: AdminCreateFaqDto) {
    return this.adminService.createFaq(dto);
  }

  @Patch('faq/:id')
  updateFaq(@Param('id') id: string, @Body() dto: AdminUpdateFaqDto) {
    return this.adminService.updateFaq(id, dto);
  }

  @Delete('faq/:id')
  deleteFaq(@Param('id') id: string) {
    return this.adminService.deleteFaq(id);
  }

  // Promos
  @Get('promos')
  listPromos() {
    return this.adminService.listPromos();
  }

  @Post('promos')
  createPromo(@Body() dto: AdminCreatePromoDto) {
    return this.adminService.createPromo(dto);
  }

  @Patch('promos/:id')
  updatePromo(@Param('id') id: string, @Body() dto: AdminUpdatePromoDto) {
    return this.adminService.updatePromo(id, dto);
  }

  @Delete('promos/:id')
  deletePromo(@Param('id') id: string) {
    return this.adminService.deletePromo(id);
  }

  // Marketing Campaigns
  @Get('campaigns')
  listCampaigns() {
    return this.adminService.listCampaigns();
  }

  @Post('campaigns')
  createCampaign(@Body() dto: AdminCreateCampaignDto) {
    return this.adminService.createCampaign(dto);
  }

  @Patch('campaigns/:id')
  updateCampaign(
    @Param('id') id: string,
    @Body() dto: AdminUpdateCampaignDto,
  ) {
    return this.adminService.updateCampaign(id, dto);
  }

  @Delete('campaigns/:id')
  deleteCampaign(@Param('id') id: string) {
    return this.adminService.deleteCampaign(id);
  }

  @Post('campaigns/:id/test')
  @HttpCode(HttpStatus.OK)
  testCampaign(
    @Param('id') id: string,
    @Body() dto: AdminTestCampaignDto,
  ) {
    return this.adminService.testCampaign(id, dto.email);
  }

  @Post('campaigns/:id/send')
  @HttpCode(HttpStatus.OK)
  sendCampaign(@Param('id') id: string) {
    return this.adminService.sendCampaign(id);
  }

  // Pages
  @Get('pages')
  listPages() {
    return this.adminService.listPages();
  }

  @Put('pages/:slug')
  upsertPage(@Param('slug') slug: string, @Body() dto: AdminUpdatePageDto) {
    return this.adminService.upsertPage(slug, dto);
  }

  // Settings
  @Get('settings')
  getSettings() {
    return this.adminService.getSettings();
  }

  @Patch('settings')
  updateSettings(@Body() dto: AdminUpdateSettingsDto) {
    return this.adminService.updateSettings(dto);
  }
}
