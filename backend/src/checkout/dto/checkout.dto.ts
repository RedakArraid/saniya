import { PaymentMethod } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CheckoutQuoteDto {
  @IsString({ message: 'Mode de livraison invalide.' })
  @IsNotEmpty({ message: 'Mode de livraison requis.' })
  shippingMethodCode: string;

  @IsEnum(PaymentMethod, { message: 'Mode de paiement invalide.' })
  paymentMethod: PaymentMethod;

  @IsString({ message: 'Pays invalide.' })
  @IsNotEmpty({ message: 'Pays requis.' })
  country: string;

  @IsOptional()
  @IsString()
  postalCode?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  boxtalOfferCode?: string;
}
