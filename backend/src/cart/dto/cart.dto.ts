import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';

export class AddCartItemDto {
  @IsString({ message: 'Identifiant produit invalide.' })
  @IsNotEmpty({ message: 'Identifiant produit requis.' })
  productId: string;

  @IsOptional()
  @IsString({ message: 'Identifiant variante invalide.' })
  variantId?: string;

  @IsInt({ message: 'La quantité doit être un entier.' })
  @Min(1, { message: 'La quantité doit être au moins 1.' })
  @Max(99, { message: 'La quantité maximale par article est 99.' })
  quantity: number;
}

export class UpdateCartItemDto {
  @IsInt({ message: 'La quantité doit être un entier.' })
  @Min(0, { message: 'La quantité ne peut pas être négative.' })
  @Max(99, { message: 'La quantité maximale par article est 99.' })
  quantity: number;
}

export class ApplyPromoDto {
  @IsString({ message: 'Code promo invalide.' })
  @IsNotEmpty({ message: 'Veuillez saisir un code promo.' })
  code: string;
}
