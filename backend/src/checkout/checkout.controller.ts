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
  getRelayPoints(
    @Query('postalCode') postalCode?: string,
    @Query('city') city?: string,
    @Query('country') country?: string,
    @Query('networks') networks?: string,
  ) {
    const networkList = networks
      ? networks
          .split(',')
          .map((n) => n.trim())
          .filter(Boolean)
      : undefined;
    return this.checkoutService.getRelayPoints({
      postalCode,
      city,
      country,
      networks: networkList,
    });
  }

  @Get('checkout/shipping-offers')
  @UseGuards(OptionalJwtAuthGuard)
  getShippingOffers(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Query('country') country?: string,
    @Query('postalCode') postalCode?: string,
    @Query('city') city?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.checkoutService.getShippingOffers(
      req,
      res,
      { country, postalCode, city },
      user?.id,
    );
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
