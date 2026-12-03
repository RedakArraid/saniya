import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { RawBodyRequest } from '@nestjs/common/interfaces';
import { Request } from 'express';
import { MockPaymentConfirmDto, PaypalCaptureDto } from './dto/payments.dto';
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

  @Post('paypal/capture')
  @HttpCode(HttpStatus.OK)
  paypalCapture(@Body() dto: PaypalCaptureDto, @Req() req: Request) {
    return this.paymentsService.paypalCapture(dto, req);
  }
}
