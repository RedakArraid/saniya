import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class MockPaymentConfirmDto {
  @IsString()
  @IsNotEmpty({ message: 'Le numéro de commande est requis.' })
  orderNumber: string;

  @IsString()
  @IsNotEmpty({ message: 'Le jeton de commande est requis.' })
  guestAccessToken: string;

  @IsOptional()
  @IsString()
  cardNumber?: string;

  @IsOptional()
  @IsString()
  exp?: string;

  @IsOptional()
  @IsString()
  cvc?: string;

  @IsOptional()
  @IsString()
  holderName?: string;
}

export class PaypalCaptureDto {
  @IsString()
  @IsNotEmpty({ message: 'Le numéro de commande est requis.' })
  orderNumber: string;

  @IsString()
  @IsNotEmpty({ message: 'L\'identifiant PayPal est requis.' })
  paypalOrderId: string;
}

export class StripeVerifyDto {
  @IsString()
  @IsNotEmpty({ message: 'Le numéro de commande est requis.' })
  orderNumber: string;

  @IsOptional()
  @IsString()
  guestAccessToken?: string;
}
