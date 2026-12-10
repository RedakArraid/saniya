import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RawBodyRequest } from '@nestjs/common/interfaces';
import { Request } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import {
  MockPaymentConfirmDto,
  PaypalCaptureDto,
  StripeVerifyDto,
} from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('mock/confirm')
  @HttpCode(HttpStatus.OK)
  mockConfirm(@Body() dto: MockPaymentConfirmDto, @Req() req: Request) {
    return this.paymentsService.mockConfirm(dto, req);
  }

  @Post('stripe/webhook')
  @HttpCode(HttpStatus.OK)
  stripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    return this.paymentsService.handleStripeWebhook(req, signature);
  }

  @Post('stripe/verify')
  @UseGuards(OptionalJwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  verifyStripe(
    @Body() dto: StripeVerifyDto,
    @Req() req: Request,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.paymentsService.verifyStripePayment(dto, req, user);
  }

  @Post('paypal/capture')
  @HttpCode(HttpStatus.OK)
  paypalCapture(@Body() dto: PaypalCaptureDto, @Req() req: Request) {
    return this.paymentsService.paypalCapture(dto, req);
  }
}
