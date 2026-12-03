import { ContactSubject } from '@prisma/client';
import { IsEmail, IsEnum, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class CreateContactDto {
  @IsString()
  @IsNotEmpty({ message: 'Votre nom est requis.' })
  name: string;

  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;

  @IsEnum(ContactSubject, { message: 'Sujet invalide.' })
  subject: ContactSubject;

  @IsString()
  @IsNotEmpty({ message: 'Votre message est requis.' })
  @MinLength(5, {
    message: 'Votre message doit contenir au moins 5 caractères.',
  })
  message: string;
}
