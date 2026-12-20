import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as Handlebars from 'handlebars';
import * as nodemailer from 'nodemailer';
import { join } from 'path';
import {
  formatDateFr,
  formatPriceCents,
  PAYMENT_METHOD_LABELS,
  SHIPPING_METHOD_LABELS,
} from '../common/utils/format';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter | null;
  private readonly from: string;
  private readonly appUrl: string;
  private readonly templateCache = new Map<string, Handlebars.TemplateDelegate>();
  private layoutTemplate: Handlebars.TemplateDelegate | null = null;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    const port = Number(this.config.get<string>('SMTP_PORT') || 1025);
    this.from =
      this.config.get<string>('MAIL_FROM') ||
      'Saniya Beauty <contact@saniyabeauty.com>';
    this.appUrl =
      this.config.get<string>('APP_URL') || 'http://localhost:8088';

    if (host) {
      const user = this.config.get<string>('SMTP_USER');
      const pass = this.config.get<string>('SMTP_PASS');
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        ...(user && pass ? { auth: { user, pass } } : {}),
      });
    } else {
      this.transporter = null;
      this.logger.warn('SMTP_HOST non défini — envoi d\'e-mails désactivé.');
    }
  }

  private resolveTemplatePath(name: string): string {
    const candidates = [
      join(__dirname, 'templates', `${name}.hbs`),
      join(process.cwd(), 'src', 'mail', 'templates', `${name}.hbs`),
      join(process.cwd(), 'dist', 'src', 'mail', 'templates', `${name}.hbs`),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    throw new Error(`Template e-mail introuvable : ${name}.hbs`);
  }

  private getTemplate(name: string): Handlebars.TemplateDelegate {
    const cached = this.templateCache.get(name);
    if (cached) return cached;
    const source = fs.readFileSync(this.resolveTemplatePath(name), 'utf-8');
    const compiled = Handlebars.compile(source);
    this.templateCache.set(name, compiled);
    return compiled;
  }

  private getLayout(): Handlebars.TemplateDelegate {
    if (!this.layoutTemplate) {
      const source = fs.readFileSync(
        this.resolveTemplatePath('layout'),
        'utf-8',
      );
      this.layoutTemplate = Handlebars.compile(source);
    }
    return this.layoutTemplate;
  }

  render(templateName: string, subject: string, context: Record<string, any>): string {
    const bodyTemplate = this.getTemplate(templateName);
    const body = bodyTemplate({ ...context, appUrl: this.appUrl });
    const layout = this.getLayout();
    return layout({ subject, body });
  }

  async sendTemplate(
    to: string,
    subject: string,
    templateName: string,
    context: Record<string, any>,
  ): Promise<void> {
    if (!this.transporter) {
      return;
    }
    try {
      const html = this.render(templateName, subject, context);
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject,
        html,
      });
    } catch (err) {
      this.logger.error(
        `Erreur envoi e-mail (${templateName}) vers ${to}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async sendWelcome(email: string, firstName: string) {
    await this.sendTemplate(
      email,
      'Bienvenue chez Saniya Beauty !',
      'welcome',
      { firstName },
    );
  }

  async sendPasswordReset(email: string, firstName: string, token: string) {
    const resetUrl = `${this.appUrl}/reinitialiser-mot-de-passe?token=${encodeURIComponent(token)}`;
    await this.sendTemplate(
      email,
      'Réinitialisation de votre mot de passe — Saniya Beauty',
      'reset-password',
      { firstName, resetUrl },
    );
  }

  async sendOrderConfirmation(order: any) {
    const items = (order.items ?? []).map((it: any) => ({
      productName: it.variantName
        ? `${it.productName} (${it.variantName})`
        : it.productName,
      volumeMl: it.volumeMl,
      quantity: it.quantity,
      lineTotalFormatted: formatPriceCents(it.unitPriceCents * it.quantity),
    }));
    const trackUrl = `${this.appUrl}/commande/confirmation/${encodeURIComponent(order.number)}?token=${encodeURIComponent(order.guestAccessToken)}`;

    await this.sendTemplate(
      order.email,
      `Confirmation de votre commande ${order.number} — Saniya Beauty`,
      'order-confirmation',
      {
        orderNumber: order.number,
        orderDate: formatDateFr(order.createdAt || new Date()),
        shippingAddress: order.shippingAddress,
        relayPoint: order.relayPoint,
        shippingMethodName:
          SHIPPING_METHOD_LABELS[order.shippingMethodCode] ||
          order.shippingMethodCode,
        paymentMethodLabel:
          PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod,
        items,
        subtotalFormatted: formatPriceCents(order.subtotalCents),
        hasDiscount: order.discountCents > 0,
        promoCode: order.promoCode,
        discountFormatted: formatPriceCents(order.discountCents),
        shippingFormatted:
          order.shippingCents === 0
            ? 'Offerte'
            : formatPriceCents(order.shippingCents),
        hasCodFee: order.codFeeCents > 0,
        codFeeFormatted: formatPriceCents(order.codFeeCents),
        totalFormatted: formatPriceCents(order.totalCents),
        trackUrl,
      },
    );
  }

  async sendOrderShipped(order: any, note?: string) {
    const trackUrl = `${this.appUrl}/commande/confirmation/${encodeURIComponent(order.number)}?token=${encodeURIComponent(order.guestAccessToken)}`;
    await this.sendTemplate(
      order.email,
      `Votre commande ${order.number} a été expédiée — Saniya Beauty`,
      'order-shipped',
      {
        orderNumber: order.number,
        trackingNumber: order.trackingNumber,
        note,
        trackUrl,
      },
    );
  }

  async sendOrderDelivered(order: any) {
    await this.sendTemplate(
      order.email,
      `Votre commande ${order.number} a été livrée — Saniya Beauty`,
      'order-delivered',
      {
        orderNumber: order.number,
      },
    );
  }

  async sendContactAck(
    email: string,
    name: string,
    subjectLabel: string,
    message: string,
  ) {
    await this.sendTemplate(
      email,
      'Nous avons bien reçu votre message — Saniya Beauty',
      'contact-ack',
      { name, subjectLabel, message },
    );
  }

  async sendContactAdmin(
    adminEmail: string,
    name: string,
    email: string,
    subjectLabel: string,
    message: string,
  ) {
    await this.sendTemplate(
      adminEmail,
      `[Contact] ${subjectLabel} — ${name}`,
      'contact-admin',
      { name, email, subjectLabel, message },
    );
  }

  async sendNewsletterWelcome(email: string, unsubscribeToken: string) {
    const unsubscribeUrl = `${this.appUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
    await this.sendTemplate(
      email,
      'Bienvenue dans la newsletter Saniya Beauty !',
      'newsletter-welcome',
      { unsubscribeUrl },
    );
  }

  async sendRestockNotification(
    email: string,
    customerName: string | null,
    product: { name: string; slug: string; priceCents: number; volumeMl: number },
  ) {
    const productUrl = `${this.appUrl}/produit/${encodeURIComponent(product.slug)}`;
    await this.sendTemplate(
      email,
      `${product.name} est de retour chez Saniya Beauty !`,
      'restock-alert',
      {
        customerName,
        productName: product.name,
        volumeMl: product.volumeMl,
        priceFormatted: formatPriceCents(product.priceCents),
        productUrl,
      },
    );
  }

  async sendMarketingCampaign(
    to: string,
    campaign: {
      subject: string;
      headline: string;
      body: string;
      ctaLabel: string;
      ctaUrl: string;
      promoCode?: string | null;
    },
    options?: {
      promoLabel?: string | null;
      promoDescription?: string | null;
      unsubscribeToken?: string | null;
    },
  ) {
    const rawUrl = (campaign.ctaUrl || '/boutique').trim();
    let fullUrl = rawUrl.startsWith('http')
      ? rawUrl
      : `${this.appUrl}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
    if (campaign.promoCode && !/[?&]promo=/i.test(fullUrl)) {
      fullUrl += `${fullUrl.includes('?') ? '&' : '?'}promo=${encodeURIComponent(campaign.promoCode.trim().toUpperCase())}`;
    }
    const bodyParagraphs = (campaign.body || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const unsubscribeUrl = options?.unsubscribeToken
      ? `${this.appUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(options.unsubscribeToken)}`
      : null;

    await this.sendTemplate(to, campaign.subject, 'marketing-campaign', {
      headline: campaign.headline,
      bodyParagraphs,
      ctaLabel: campaign.ctaLabel || 'Découvrir la boutique',
      ctaUrl: fullUrl,
      promoCode: campaign.promoCode?.trim().toUpperCase() || null,
      promoLabel: options?.promoLabel ?? null,
      promoDescription: options?.promoDescription ?? null,
      unsubscribeUrl,
    });
  }
}
