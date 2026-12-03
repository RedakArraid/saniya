import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;

  @IsString({ message: 'Mot de passe invalide.' })
  @MinLength(8, {
    message: 'Le mot de passe doit contenir au moins 8 caractères.',
  })
  password: string;

  @IsString({ message: 'Prénom invalide.' })
  @IsNotEmpty({ message: 'Le prénom est requis.' })
  firstName: string;

  @IsString({ message: 'Nom invalide.' })
  @IsNotEmpty({ message: 'Le nom est requis.' })
  lastName: string;

  @IsOptional()
  @IsString({ message: 'Numéro de téléphone invalide.' })
  phone?: string;

  @IsOptional()
  @IsBoolean()
  newsletterOptIn?: boolean;
}

export class LoginDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;

  @IsString({ message: 'Mot de passe requis.' })
  @IsNotEmpty({ message: 'Le mot de passe est requis.' })
  password: string;

  @IsOptional()
  @IsBoolean()
  remember?: boolean;
}

export class ForgotPasswordDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;
}

export class ResetPasswordDto {
  @IsString({ message: 'Jeton invalide.' })
  @IsNotEmpty({ message: 'Jeton requis.' })
  token: string;

  @IsString({ message: 'Mot de passe invalide.' })
  @MinLength(8, {
    message: 'Le mot de passe doit contenir au moins 8 caractères.',
  })
  password: string;
}
