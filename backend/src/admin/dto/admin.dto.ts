import {
  CampaignAudience,
  ContactStatus,
  OrderStatus,
  PromoScope,
  PromoType,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class AdminProductVariantDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsString()
  @IsNotEmpty()
  optionType: string;

  @IsString()
  @IsNotEmpty()
  optionValue: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  colorHex?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  sku?: string | null;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCents: number;

  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(0)
  salePriceCents?: number | null;

  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(1)
  volumeMl?: number | null;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  position?: number;
}

export class AdminCreateProductDto {
  @IsString()
  @IsNotEmpty()
  slug: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  rangeId: string;

  @IsString()
  @IsNotEmpty()
  subtitle: string;

  @IsString()
  @IsNotEmpty()
  labelTagline: string;

  @IsOptional()
  @IsString()
  labelTarget?: string;

  @IsString()
  @IsNotEmpty()
  shortDescription: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsArray()
  @IsString({ each: true })
  benefits: string[];

  @IsString()
  @IsNotEmpty()
  usage: string;

  @IsOptional()
  highlights?: any;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCents: number;

  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(0)
  salePriceCents?: number | null;

  @IsOptional()
  @IsBoolean()
  showUnitPrice?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdminProductVariantDto)
  variants?: AdminProductVariantDto[];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  volumeMl: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock: number;

  @IsOptional()
  @Transform(({ value }) =>
    value === undefined
      ? undefined
      : value === null || value === ''
        ? null
        : Number(value),
  )
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(0)
  lowStockThreshold?: number | null;

  @IsOptional()
  @IsBoolean()
  isComingSoon?: boolean;

  @IsOptional()
  @IsBoolean()
  isBestSeller?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  needIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ingredientIds?: string[];
}

export class AdminUpdateProductDto {
  @IsOptional() @IsString() @IsNotEmpty() slug?: string;
  @IsOptional() @IsString() @IsNotEmpty() name?: string;
  @IsOptional() @IsString() @IsNotEmpty() rangeId?: string;
  @IsOptional() @IsString() subtitle?: string;
  @IsOptional() @IsString() labelTagline?: string;
  @IsOptional() @IsString() labelTarget?: string;
  @IsOptional() @IsString() shortDescription?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) benefits?: string[];
  @IsOptional() @IsString() usage?: string;
  @IsOptional() highlights?: any;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) priceCents?: number;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(0)
  salePriceCents?: number | null;
  @IsOptional() @IsBoolean() showUnitPrice?: boolean;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdminProductVariantDto)
  variants?: AdminProductVariantDto[];
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) volumeMl?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) stock?: number;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined
      ? undefined
      : value === null || value === ''
        ? null
        : Number(value),
  )
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(0)
  lowStockThreshold?: number | null;
  @IsOptional() @IsBoolean() isComingSoon?: boolean;
  @IsOptional() @IsBoolean() notifyRestockSubscribers?: boolean;
  @IsOptional() @IsBoolean() isBestSeller?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) needIds?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) ingredientIds?: string[];
}

export class AdminUpdateOrderStatusDto {
  @IsEnum(OrderStatus, { message: 'Statut de commande invalide.' })
  status: OrderStatus;

  @IsOptional()
  @IsString()
  trackingNumber?: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class AdminUpdateReviewDto {
  @IsOptional()
  @IsBoolean()
  isApproved?: boolean;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
}

export class AdminUpdateMessageDto {
  @IsEnum(ContactStatus, { message: 'Statut de message invalide.' })
  status: ContactStatus;
}

export class AdminCreateArticleDto {
  @IsString() @IsNotEmpty() slug: string;
  @IsString() @IsNotEmpty() title: string;
  @IsString() @IsNotEmpty() subtitle: string;
  @IsString() @IsNotEmpty() categoryId: string;
  @IsString() @IsNotEmpty() heroImage: string;
  @IsString() @IsNotEmpty() coverImage: string;
  @IsString() @IsNotEmpty() excerpt: string;
  @IsNotEmpty() content: any;
  @IsOptional() @IsBoolean() isPublished?: boolean;
}

export class AdminUpdateArticleDto {
  @IsOptional() @IsString() @IsNotEmpty() slug?: string;
  @IsOptional() @IsString() @IsNotEmpty() title?: string;
  @IsOptional() @IsString() subtitle?: string;
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @IsString() heroImage?: string;
  @IsOptional() @IsString() coverImage?: string;
  @IsOptional() @IsString() excerpt?: string;
  @IsOptional() content?: any;
  @IsOptional() @IsBoolean() isPublished?: boolean;
}

export class AdminCreateFaqDto {
  @IsString() @IsNotEmpty() question: string;
  @IsString() @IsNotEmpty() answer: string;
  @IsString() @IsNotEmpty() category: string;
  @IsOptional() @Type(() => Number) @IsInt() position?: number;
  @IsOptional() @IsBoolean() showOnContact?: boolean;
}

export class AdminUpdateFaqDto {
  @IsOptional() @IsString() @IsNotEmpty() question?: string;
  @IsOptional() @IsString() @IsNotEmpty() answer?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @Type(() => Number) @IsInt() position?: number;
  @IsOptional() @IsBoolean() showOnContact?: boolean;
}

export class AdminCreatePromoDto {
  @IsString() @IsNotEmpty() code: string;
  @IsOptional() @IsString() description?: string | null;
  @IsEnum(PromoType) type: PromoType;
  @Type(() => Number) @IsInt() @Min(0) value: number;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  buyQuantity?: number | null;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  getQuantity?: number | null;
  @IsOptional() @IsEnum(PromoScope) scope?: PromoScope;
  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  rangeId?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) productIds?: string[];
  @IsOptional() @IsBoolean() isAutoApply?: boolean;
  @IsOptional() @IsBoolean() showBanner?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minSubtotalCents?: number;
  @IsOptional() @IsDateString() startsAt?: string | null;
  @IsOptional() @IsDateString() endsAt?: string | null;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  maxUses?: number | null;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  maxUsesPerCustomer?: number | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class AdminUpdatePromoDto {
  @IsOptional() @IsString() @IsNotEmpty() code?: string;
  @IsOptional() @IsString() description?: string | null;
  @IsOptional() @IsEnum(PromoType) type?: PromoType;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) value?: number;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  buyQuantity?: number | null;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  getQuantity?: number | null;
  @IsOptional() @IsEnum(PromoScope) scope?: PromoScope;
  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  rangeId?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) productIds?: string[];
  @IsOptional() @IsBoolean() isAutoApply?: boolean;
  @IsOptional() @IsBoolean() showBanner?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minSubtotalCents?: number;
  @IsOptional() @IsDateString() startsAt?: string | null;
  @IsOptional() @IsDateString() endsAt?: string | null;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  maxUses?: number | null;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === null || value === '' ? null : Number(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  maxUsesPerCustomer?: number | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class AdminCreateCampaignDto {
  @IsString() @IsNotEmpty() name: string;
  @IsString() @IsNotEmpty() subject: string;
  @IsString() @IsNotEmpty() headline: string;
  @IsString() @IsNotEmpty() body: string;
  @IsOptional() @IsString() ctaLabel?: string;
  @IsOptional() @IsString() ctaUrl?: string;
  @IsOptional() @IsString() promoCode?: string | null;
  @IsOptional() @IsEnum(CampaignAudience) audience?: CampaignAudience;
}

export class AdminUpdateCampaignDto {
  @IsOptional() @IsString() @IsNotEmpty() name?: string;
  @IsOptional() @IsString() @IsNotEmpty() subject?: string;
  @IsOptional() @IsString() @IsNotEmpty() headline?: string;
  @IsOptional() @IsString() @IsNotEmpty() body?: string;
  @IsOptional() @IsString() ctaLabel?: string;
  @IsOptional() @IsString() ctaUrl?: string;
  @IsOptional() @IsString() promoCode?: string | null;
  @IsOptional() @IsEnum(CampaignAudience) audience?: CampaignAudience;
}

export class AdminTestCampaignDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;
}

export class AdminUpdatePageDto {
  @IsString() @IsNotEmpty() title: string;
  @IsString() @IsNotEmpty() content: string;
}

export class AdminUpdateSettingsDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) freeShippingThresholdCents?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) codFeeCents?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) lowStockThreshold?: number;
  @IsOptional() @IsString() contactEmail?: string;
  @IsOptional() @IsString() contactPhone?: string;
  @IsOptional() @IsString() contactHours?: string;
  @IsOptional() @IsString() contactAddress?: string;
  @IsOptional() @IsString() bannerLeftText?: string;
  @IsOptional() @IsString() bannerRightText?: string;
  @IsOptional() socialLinks?: any;
}
