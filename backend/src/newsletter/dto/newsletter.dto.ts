import { IsEmail } from 'class-validator';

export class SubscribeNewsletterDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email: string;
}
