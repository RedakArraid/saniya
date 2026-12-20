import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import {
  formatDateFr,
  formatPriceCents,
  PAYMENT_METHOD_LABELS,
  SHIPPING_METHOD_LABELS,
} from '../common/utils/format';

@Injectable()
export class InvoiceService {
  generateInvoicePdf(
    order: any,
    options?: { compress?: boolean },
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        ...(options?.compress === false ? { compress: false } : {}),
      });
      const sellerName =
        process.env.INVOICE_SELLER_NAME?.trim() ||
        'Saniya Beauty — Massiratie Bamba (Entreprise Individuelle)';
      const sellerAddress =
        process.env.INVOICE_SELLER_ADDRESS?.trim() ||
        '3 rue du Moulin Fossard, 95140 Garges-lès-Gonesse, France';
      const vatMention =
        process.env.INVOICE_VAT_MENTION?.trim() ||
        'TVA non applicable, art. 293 B du CGI';
      const siret = process.env.INVOICE_LEGAL_SIRET?.trim() || '';
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header Banner
      doc.rect(0, 0, doc.page.width, 95).fill('#493024');
      doc
        .fillColor('#FAF7F0')
        .fontSize(22)
        .font('Helvetica-Bold')
        .text('SANIYA BEAUTY', 50, 28);
      doc
        .fontSize(10)
        .font('Helvetica')
        .text('Soins naturels & beurres végétaux fouettés', 50, 56);

      doc
        .fontSize(16)
        .font('Helvetica-Bold')
        .text('FACTURE', 400, 30, { align: 'right', width: 145 });
      doc
        .fontSize(10)
        .font('Helvetica')
        .text(`N° FAC-${order.number}`, 400, 52, { align: 'right', width: 145 });

      // Reset position and color
      doc.fillColor('#493024');
      let y = 120;

      // Left column: Order info
      doc.font('Helvetica-Bold').fontSize(10).text('INFORMATIONS COMMANDE', 50, y);
      doc.font('Helvetica').fontSize(10);
      doc.text(`Commande n° : ${order.number}`, 50, y + 16);
      doc.text(`Date : ${formatDateFr(order.createdAt)}`, 50, y + 32);
      doc.text(
        `Paiement : ${PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}`,
        50,
        y + 48,
      );
      doc.text(
        `Livraison : ${SHIPPING_METHOD_LABELS[order.shippingMethodCode] || order.shippingMethodCode}`,
        50,
        y + 64,
        { width: 240 },
      );

      // Right column: Shipping / Billing Address
      const addr = order.shippingAddress || {};
      doc.font('Helvetica-Bold').fontSize(10).text('DESTINATAIRE', 320, y);
      doc.font('Helvetica').fontSize(10);
      doc.text(`${addr.firstName || ''} ${addr.lastName || ''}`.trim(), 320, y + 16);
      doc.text(addr.line1 || '', 320, y + 32);
      let addrOffset = 48;
      if (addr.line2) {
        doc.text(addr.line2, 320, y + addrOffset);
        addrOffset += 16;
      }
      doc.text(
        `${addr.postalCode || ''} ${addr.city || ''} (${addr.country || 'FR'})`.trim(),
        320,
        y + addrOffset,
      );
      doc.text(`E-mail : ${order.email}`, 320, y + addrOffset + 16);
      doc.text(`Tél. : ${order.phone}`, 320, y + addrOffset + 32);

      y = 245;

      // Table Header
      doc.rect(50, y, 495, 24).fill('#FAF7F0');
      doc.fillColor('#493024').font('Helvetica-Bold').fontSize(9.5);
      doc.text('PRODUIT', 60, y + 7, { width: 220 });
      doc.text('FORMAT', 285, y + 7, { width: 60, align: 'center' });
      doc.text('QTÉ', 350, y + 7, { width: 40, align: 'center' });
      doc.text('P.U.', 395, y + 7, { width: 70, align: 'right' });
      doc.text('TOTAL', 470, y + 7, { width: 70, align: 'right' });

      y += 30;
      doc.fillColor('#493024').font('Helvetica').fontSize(10);

      for (const item of order.items ?? []) {
        const lineTotal = item.unitPriceCents * item.quantity;
        const displayName = item.variantName
          ? `${item.productName} (${item.variantName})`
          : item.productName;
        doc.text(displayName, 60, y, { width: 220 });
        doc.text(`${item.volumeMl} ml`, 285, y, { width: 60, align: 'center' });
        doc.text(String(item.quantity), 350, y, { width: 40, align: 'center' });
        doc.text(formatPriceCents(item.unitPriceCents), 395, y, {
          width: 70,
          align: 'right',
        });
        doc.text(formatPriceCents(lineTotal), 470, y, {
          width: 70,
          align: 'right',
        });

        y += 24;
        doc
          .moveTo(50, y - 5)
          .lineTo(545, y - 5)
          .strokeColor('#E9DDCE')
          .lineWidth(0.5)
          .stroke();
      }

      y += 16;

      // Totals block
      const labelX = 310;
      const valX = 460;
      const valW = 80;

      doc.font('Helvetica').fontSize(10).fillColor('#493024');
      doc.text('Sous-total :', labelX, y);
      doc.text(formatPriceCents(order.subtotalCents), valX, y, {
        width: valW,
        align: 'right',
      });
      y += 18;

      if (order.discountCents > 0) {
        doc.fillColor('#626D48');
        doc.text(
          `Remise ${order.promoCode ? `(${order.promoCode})` : ''} :`,
          labelX,
          y,
        );
        doc.text(`-${formatPriceCents(order.discountCents)}`, valX, y, {
          width: valW,
          align: 'right',
        });
        y += 18;
      }

      doc.fillColor('#493024');
      doc.text('Frais de livraison :', labelX, y);
      doc.text(
        order.shippingCents === 0
          ? 'Offerte'
          : formatPriceCents(order.shippingCents),
        valX,
        y,
        { width: valW, align: 'right' },
      );
      y += 18;

      if (order.codFeeCents > 0) {
        doc.text('Frais contre-remboursement :', labelX, y);
        doc.text(formatPriceCents(order.codFeeCents), valX, y, {
          width: valW,
          align: 'right',
        });
        y += 18;
      }

      doc
        .moveTo(labelX, y)
        .lineTo(545, y)
        .strokeColor('#493024')
        .lineWidth(1.5)
        .stroke();
      y += 8;

      doc.font('Helvetica-Bold').fontSize(11).fillColor('#493024');
      doc.text('TOTAL NET À PAYER :', labelX, y);
      doc.text(formatPriceCents(order.totalCents), valX, y, {
        width: valW,
        align: 'right',
      });
      y += 22;

      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor('#795039')
        .text(`${vatMention}.`, 300, y, { width: 240, align: 'right' });

      // Footer
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#795039')
        .text(
          `${sellerName} — ${sellerAddress}${siret ? ` — SIRET : ${siret}` : ''}`,
          50,
          748,
          { align: 'center', width: 495 },
        );
      doc.text(
        `contact@saniyabeauty.com — +33 7 82 46 02 61 — saniyabeauty.com — ${vatMention}`,
        50,
        762,
        { align: 'center', width: 495 },
      );

      doc.end();
    });
  }
}
