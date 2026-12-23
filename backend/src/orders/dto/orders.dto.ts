import { PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class ShippingAddressDto {
  @IsString()
  @IsNotEmpty({ message: 'Le prénom est requis.' })
  firstName: string;

  @IsString()
  @IsNotEmpty({ message: 'Le nom est requis.' })
  lastName: string;

  @IsString()
  @IsNotEmpty({ message: 'L\'adresse est requise.' })
  line1: string;

  @IsOptional()
  @IsString()
  line2?: string;

  @IsString()
  @IsNotEmpty({ message: 'Le code postal est requis.' })
  postalCode: string;

  @IsString()
  @IsNotEmpty({ message: 'La ville est requise.' })
  city: string;

  @IsString()
  @IsNotEmpty({ message: 'Le pays est requis.' })
  country: string;

  @IsOptional()
  @IsString()
  phone?: string;
}

export class CreateOrderDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;

  @IsString()
  @IsNotEmpty({ message: 'Le numéro de téléphone est requis.' })
  phone: string;

  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shippingAddress: ShippingAddressDto;

  @IsString()
  @IsNotEmpty({ message: 'Le mode de livraison est requis.' })
  shippingMethodCode: string;

  @IsOptional()
  @IsObject()
  relayPoint?: Record<string, any> | null;

  @IsOptional()
  @IsString()
  boxtalOfferCode?: string;

  @IsEnum(PaymentMethod, { message: 'Mode de paiement invalide.' })
  paymentMethod: PaymentMethod;

  @IsOptional()
  @IsBoolean()
  saveAddress?: boolean;
}

export class TrackOrderDto {
  @IsString()
  @IsNotEmpty({ message: 'Le numéro de commande est requis.' })
  orderNumber: string;

  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;
}
