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

    expect(html).toContain('#5A2D17');
    expect(html).toContain('#5B7B2C');
    expect(html).toContain('#FBF6F0');
    expect(html).toContain('SB2026-00459');
    expect(html).toContain('Chantilly de Mangue');
    expect(html).toContain('23,80 €');
  });
});
