import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

describe('MailService', () => {
  let service: MailService;

  beforeEach(() => {
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'APP_URL') return 'http://localhost:8088';
        if (key === 'MAIL_FROM') return 'Saniya Beauty <contact@saniyabeauty.com>';
        return undefined;
      }),
    } as unknown as ConfigService;
    service = new MailService(config);
  });

  it('renders order confirmation template with Saniya Beauty palette', () => {
    const html = service.render(
      'order-confirmation',
      'Confirmation SB2026-00459',
      {
        orderNumber: 'SB2026-00459',
        orderDate: '03 décembre 2026',
        shippingAddress: {
          firstName: 'Marie',
          lastName: 'Kouadio',
          line1: '15 Rue des Palmiers',
          postalCode: '75012',
          city: 'Paris',
          country: 'FR',
          phone: '06 00 00 00 00',
        },
        shippingMethodName: 'Livraison à domicile (2 à 5 jours ouvrés)',
        paymentMethodLabel: 'Carte bancaire',
        items: [
          {
            productName: 'Chantilly de Mangue',
            volumeMl: 200,
            quantity: 1,
            lineTotalFormatted: '18,90 €',
          },
        ],
        subtotalFormatted: '18,90 €',
        hasDiscount: false,
        shippingFormatted: '4,90 €',
        hasCodFee: false,
        totalFormatted: '23,80 €',
        trackUrl: 'http://localhost:8088/commande/SB2026-00459',
      },
    );

    expect(html).toContain('#493024');
    expect(html).toContain('#626D48');
    expect(html).toContain('#FAF7F0');
    expect(html).toContain('SB2026-00459');
    expect(html).toContain('Chantilly de Mangue');
    expect(html).toContain('23,80 €');
  });

  it('renders restock-alert template with product name, price and link', () => {
    const html = service.render(
      'restock-alert',
      'Chantilly de Mangue est de retour !',
      {
        customerName: 'Amina',
        productName: 'Chantilly de Mangue',
        volumeMl: 200,
        priceFormatted: '16,90 €',
        productUrl: 'http://localhost:8088/produit/chantilly-de-mangue',
      },
    );

    expect(html).toContain('#493024');
    expect(html).toContain('#626D48');
    expect(html).toContain('Amina');
    expect(html).toContain('Chantilly de Mangue');
    expect(html).toContain('16,90 €');
    expect(html).toContain('http://localhost:8088/produit/chantilly-de-mangue');
  });

  it('renders marketing-campaign template with headline, paragraphs, promo and CTA', () => {
    const html = service.render(
      'marketing-campaign',
      'Offre spéciale Saniya Beauty',
      {
        headline: '1 acheté = 1 offert sur la Gamme Corps',
        bodyParagraphs: ['Profitez de notre offre du week-end.', 'Quantités limitées.'],
        promoCode: 'DUO2026',
        promoLabel: '1 acheté, 1 offert',
        promoDescription: 'Sur toutes les chantillys corps',
        ctaLabel: "J'en profite",
        ctaUrl: 'http://localhost:8088/boutique?promo=DUO2026',
        unsubscribeUrl: 'http://localhost:8088/api/newsletter/unsubscribe?token=abc',
      },
    );

    expect(html).toContain('#493024');
    expect(html).toContain('#626D48');
    expect(html).toContain('1 acheté &#x3D; 1 offert sur la Gamme Corps');
    expect(html).toContain('DUO2026');
    expect(html).toContain('http://localhost:8088/boutique?promo=DUO2026');
    expect(html).toContain('Se désinscrire');
  });
});
