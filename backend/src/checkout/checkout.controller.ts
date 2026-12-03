import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { CheckoutService } from './checkout.service';
import { CheckoutQuoteDto } from './dto/checkout.dto';

@Controller()
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Get('shipping-methods')
  getShippingMethods() {
    return this.checkoutService.getShippingMethods();
  }

  @Get('relay-points')
  getRelayPoints(@Query('postalCode') postalCode?: string) {
    return this.checkoutService.getRelayPoints(postalCode);
  }

  @Post('checkout/quote')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalJwtAuthGuard)
  getQuote(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: CheckoutQuoteDto,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.checkoutService.getQuote(req, res, dto, user?.id);
  }
}
