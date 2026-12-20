import { Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class GetProductsQueryDto {
  @IsOptional()
  @IsString()
  range?: string;

  @IsOptional()
  @IsString()
  needs?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @IsIn(['popularity', 'price_asc', 'price_desc', 'newest', 'rating'])
  sort?: 'popularity' | 'price_asc' | 'price_desc' | 'newest' | 'rating';

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  bestSeller?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 12;
}

export class CreateRestockRequestDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  customerName?: string;
}
