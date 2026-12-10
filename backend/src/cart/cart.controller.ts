import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { CartService } from './cart.service';
import { AddCartItemDto, ApplyPromoDto, UpdateCartItemDto } from './dto/cart.dto';

@Controller('cart')
@UseGuards(OptionalJwtAuthGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  private applyNoCacheHeaders(res: Response) {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private',
    );
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Vary', 'Origin, Cookie, X-Cart-Token');
  }

  @Get()
  getCart(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ) {
    this.applyNoCacheHeaders(res);
    return this.cartService.getCart(req, res, user?.id);
  }

  @Post('items')
  addItem(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: AddCartItemDto,
    @CurrentUser() user?: AuthUser,
  ) {
    this.applyNoCacheHeaders(res);
    return this.cartService.addItem(req, res, dto, user?.id);
  }

  @Patch('items/:productId')
  updateItem(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('productId') productId: string,
    @Body() dto: UpdateCartItemDto,
    @CurrentUser() user?: AuthUser,
  ) {
    this.applyNoCacheHeaders(res);
    return this.cartService.updateItem(req, res, productId, dto, user?.id);
  }

  @Delete('items/:productId')
  removeItem(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('productId') productId: string,
    @CurrentUser() user?: AuthUser,
  ) {
    this.applyNoCacheHeaders(res);
    return this.cartService.removeItem(req, res, productId, user?.id);
  }

  @Delete()
  clearCart(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ) {
    this.applyNoCacheHeaders(res);
    return this.cartService.clearCart(req, res, user?.id);
  }

  @Post('promo')
  applyPromo(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: ApplyPromoDto,
    @CurrentUser() user?: AuthUser,
  ) {
    this.applyNoCacheHeaders(res);
    return this.cartService.applyPromo(req, res, dto, user?.id);
  }

  @Delete('promo')
  removePromo(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ) {
    this.applyNoCacheHeaders(res);
    return this.cartService.removePromo(req, res, user?.id);
  }
}
