import { IsArray, IsString } from 'class-validator';

export class MergeFavoritesDto {
  @IsArray({ message: 'La liste des produits est invalide.' })
  @IsString({ each: true })
  productIds: string[];
}
