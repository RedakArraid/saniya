import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateBoxtalShipmentDto {
  @IsString()
  @IsNotEmpty({ message: "Le code d'offre Boxtal est requis." })
  shippingOfferCode: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.05)
  @Max(100)
  weightKg?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(200)
  lengthCm?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(200)
  widthCm?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(200)
  heightCm?: number;

  @IsOptional()
  @IsIn(['PDF_A4', 'PDF_10x15'])
  labelType?: 'PDF_A4' | 'PDF_10x15';

  @IsOptional()
  @IsBoolean()
  insured?: boolean;

  @IsOptional()
  @IsString()
  pickupPointCode?: string;
}
