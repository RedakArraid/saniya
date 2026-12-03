import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class CreateReviewDto {
  @Type(() => Number)
  @IsInt({ message: 'La note doit être un entier entre 1 et 5.' })
  @Min(1, { message: 'La note minimale est 1.' })
  @Max(5, { message: 'La note maximale est 5.' })
  rating: number;

  @IsString({ message: 'Commentaire invalide.' })
  @IsNotEmpty({ message: 'Veuillez saisir un commentaire.' })
  @MinLength(3, {
    message: 'Le commentaire doit contenir au moins 3 caractères.',
  })
  comment: string;
}

export class GetReviewsQueryDto {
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
  limit?: number = 10;
}
