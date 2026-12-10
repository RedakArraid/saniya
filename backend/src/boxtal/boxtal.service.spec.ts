import * as crypto from 'crypto';
import { BoxtalService } from './boxtal.service';

describe('BoxtalService', () => {
  let service: BoxtalService;
  let configValues: Record<string, string | undefined>;
  let prismaMock: any;
  let mailMock: any;

  beforeEach(() => {
    configValues = {
      BOXTAL_ENV: 'test',
      BOXTAL_ACCESS_KEY: 'bxt_test_key',
      BOXTAL_SECRET_KEY: 'bxt_test_secret',
      BOXTAL_WEBHOOK_SECRET: 'webhook_secret_123',
    };
    const configMock = {
      get: jest.fn((key: string) => configValues[key]),
    } as any;
    prismaMock = {
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    mailMock = {
      sendOrderShipped: jest.fn().mockResolvedValue(undefined),
      sendOrderDelivered: jest.fn().mockResolvedValue(undefined),
    };
    service = new BoxtalService(prismaMock, configMock, mailMock);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('verifies HMAC-SHA256 webhook signature correctly', () => {
    const body = Buffer.from('{"event":"TRACKING_CHANGED","shippingOrderId":"ORD-1"}');
    const sig = crypto
      .createHmac('sha256', 'webhook_secret_123')
      .update(body)
      .digest('hex');

    expect(service.verifyWebhookSignature(body, sig)).toBe(true);
    expect(service.verifyWebhookSignature(body, `sha256=${sig}`)).toBe(true);
    expect(service.verifyWebhookSignature(body, 'deadbeef')).toBe(false);
    expect(service.verifyWebhookSignature(body, undefined)).toBe(false);
  });

  it('normalizes Boxtal parcel points with carrier labels and opening hours', () => {
    const normalized = service.normalizeParcelPoint({
      distanceFromSearchLocation: 428.7,
      parcelPoint: {
        code: 'FR-075012',
        name: 'TABAC DU MARCHÉ',
        network: 'MONR_NETWORK',
        location: {
          number: '14',
          street: 'Rue Crozatier',
          zipCode: '75012',
          city: 'Paris',
          country: 'FR',
          position: { latitude: 48.848, longitude: 2.382 },
        },
        openingDays: [
          {
            weekday: 'MONDAY',
            openingPeriods: [{ openingTime: '08:30', closingTime: '19:30' }],
          },
          {
            weekday: 'SATURDAY',
            openingPeriods: [{ openingTime: '09:00', closingTime: '18:00' }],
          },
        ],
      },
    });

    expect(normalized).toEqual({
      id: 'FR-075012',
      code: 'FR-075012',
      name: 'TABAC DU MARCHÉ',
      address: '14 Rue Crozatier',
      postalCode: '75012',
      city: 'Paris',
      country: 'FR',
      network: 'MONR_NETWORK',
      carrierLabel: 'Mondial Relay',
      distanceMeters: 429,
      latitude: 48.848,
      longitude: 2.382,
      hours: 'Lun 08:30-19:30 • Sam 09:00-18:00',
    });
  });

  it('caches Boxtal OAuth token until expiration window', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ accessToken: 'tok_boxtal_abc', expiresIn: 3600 }),
    } as any);

    const t1 = await service.getAccessToken();
    const t2 = await service.getAccessToken();

    expect(t1).toBe('tok_boxtal_abc');
    expect(t2).toBe('tok_boxtal_abc');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.boxtal.build/iam/account-app/token',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
