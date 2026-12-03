import { Injectable } from '@nestjs/common';
import { ContactSubject } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContactDto } from './dto/contact.dto';

const SUBJECT_LABELS: Record<ContactSubject, string> = {
  ORDER: 'Commande',
  PRODUCT: 'Produit',
  DELIVERY: 'Livraison',
  PARTNERSHIP: 'Partenariat',
  OTHER: 'Autre',
};

@Injectable()
export class ContactService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async submit(dto: CreateContactDto) {
    const name = dto.name.trim();
    const email = dto.email.trim().toLowerCase();
    const message = dto.message.trim();

    await this.prisma.contactMessage.create({
      data: {
        name,
        email,
        subject: dto.subject,
        message,
      },
    });

    const settings = await this.prisma.storeSettings.findUnique({
      where: { id: 1 },
    });
    const adminEmail =
      settings?.contactEmail ||
      process.env.ADMIN_EMAIL ||
      'contact@saniyabeauty.com';
    const subjectLabel = SUBJECT_LABELS[dto.subject] || dto.subject;

    await Promise.all([
      this.mail.sendContactAck(email, name, subjectLabel, message),
      this.mail.sendContactAdmin(adminEmail, name, email, subjectLabel, message),
    ]);

    return { ok: true };
  }
}
