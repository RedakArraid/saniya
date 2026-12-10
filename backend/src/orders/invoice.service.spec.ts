import { InvoiceService } from './invoice.service';

describe('InvoiceService', () => {
  let service: InvoiceService;

  beforeEach(() => {
    service = new InvoiceService();
  });

  it('generates a valid PDF with VAT exemption notice and seller legal details', async () => {
    const pdfBuffer = await service.generateInvoicePdf(
      {
        number: 'SB2026-00001',
        createdAt: new Date('2026-12-10T10:00:00Z'),
        paymentMethod: 'CARD',
        shippingMethodCode: 'RELAY',
        email: 'client@example.com',
        phone: '+33612345678',
        shippingAddress: {
          firstName: 'Amina',
          lastName: 'Touré',
          line1: '12 rue de la Paix',
          postalCode: '75002',
          city: 'Paris',
          country: 'FR',
        },
        items: [
          {
            productName: 'Chantilly Karité Vanille Sugar',
            volumeMl: 200,
            quantity: 2,
            unitPriceCents: 1590,
          },
        ],
        subtotalCents: 3180,
        discountCents: 0,
        shippingCents: 390,
        codFeeCents: 0,
        totalCents: 3570,
      },
      { compress: false },
    );

    const rawPdf = pdfBuffer.toString('latin1');
    expect(rawPdf.startsWith('%PDF-')).toBe(true);

    const decodedPdfText = rawPdf.replace(/\[([^\]]+)\]\s*TJ/g, (_, inner) => {
      const hexChunks = [...inner.matchAll(/<([0-9a-fA-F]+)>/g)].map((m) =>
        Buffer.from(m[1], 'hex').toString('latin1'),
      );
      return hexChunks.join('');
    });

    expect(decodedPdfText).toContain('FAC-SB2026-00001');
    expect(decodedPdfText).toContain('TOTAL NET');
    expect(decodedPdfText).toContain('TVA non applicable, art. 293 B du CGI');
    expect(decodedPdfText).toContain('Massiratie Bamba');
    expect(decodedPdfText).toContain(
      '3 rue du Moulin Fossard, 95140 Garges-lès-Gonesse',
    );
  });
});
