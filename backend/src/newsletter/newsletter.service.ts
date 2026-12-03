import { BadRequestException, Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { SubscribeNewsletterDto } from './dto/newsletter.dto';

@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async subscribe(dto: SubscribeNewsletterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.newsletterSubscriber.findUnique({
      where: { email },
    });

    let token: string;
    if (existing) {
      token = existing.unsubscribeToken;
    } else {
      token = crypto.randomBytes(20).toString('hex');
      await this.prisma.newsletterSubscriber.create({
        data: { email, unsubscribeToken: token },
      });
    }

    await this.prisma.user.updateMany({
      where: { email },
      data: { newsletterOptIn: true },
    });

    await this.mail.sendNewsletterWelcome(email, token);
    return { ok: true };
  }

  async unsubscribe(token?: string) {
    if (!token || !token.trim()) {
      throw new BadRequestException('Jeton de désinscription manquant.');
    }

    const sub = await this.prisma.newsletterSubscriber.findUnique({
      where: { unsubscribeToken: token.trim() },
    });

    if (sub) {
      await this.prisma.$transaction([
        this.prisma.newsletterSubscriber.delete({ where: { id: sub.id } }),
        this.prisma.user.updateMany({
          where: { email: sub.email },
          data: { newsletterOptIn: false },
        }),
      ]);
    }

    return { ok: true };
  }
}
