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
        status: 'AVAILABLE',
        network: 'MONR',
        location: {
          street: '14 Rue Crozatier',
          postalCode: '75012',
          city: 'Paris',
          countryIsoCode: 'FR',
          position: { latitude: 48.848, longitude: 2.382 },
        },
        openingDays: {
          MONDAY: [{ openingTime: '08:30', closingTime: '19:30' }],
          SATURDAY: [{ openingTime: '09:00', closingTime: '18:00' }],
        },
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
      network: 'MONR',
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

  describe('resolveDefaultOfferForOrder', () => {
    it('returns default HOME offer and supports env override', () => {
      expect(
        service.resolveDefaultOfferForOrder({ shippingMethodCode: 'HOME' }),
      ).toBe('POFR-ColissimoAccess');

      configValues.BOXTAL_DEFAULT_HOME_OFFER = 'POFR-ColissimoExpert';
      expect(
        service.resolveDefaultOfferForOrder({ shippingMethodCode: 'HOME' }),
      ).toBe('POFR-ColissimoExpert');
    });

    it('maps RELAY networks to their corresponding Boxtal offer code', () => {
      expect(
        service.resolveDefaultOfferForOrder({
          shippingMethodCode: 'RELAY',
          relayPoint: { network: 'MONR' },
        }),
      ).toBe('MONR-CpourToi');
      expect(
        service.resolveDefaultOfferForOrder({
          shippingMethodCode: 'RELAY',
          relayPoint: { network: 'POFR' },
        }),
      ).toBe('POFR-ColissimoPointRetrait');
      expect(
        service.resolveDefaultOfferForOrder({
          shippingMethodCode: 'RELAY',
          relayPoint: { network: 'CHRP' },
        }),
      ).toBe('CHRP-Chrono2ShopDirect');
      expect(
        service.resolveDefaultOfferForOrder({
          shippingMethodCode: 'RELAY',
          relayPoint: { network: 'SOGP' },
        }),
      ).toBe('SOGP-RelaisColis');
      expect(
        service.resolveDefaultOfferForOrder({
          shippingMethodCode: 'RELAY',
          relayPoint: { network: 'UNKNOWN' },
        }),
      ).toBe('MONR-CpourToi');
    });
  });

  describe('autoCreateShipmentForOrder', () => {
    const setCompleteSender = () => {
      configValues.BOXTAL_SENDER_FIRSTNAME = 'Bamba';
      configValues.BOXTAL_SENDER_LASTNAME = 'Massiratie';
      configValues.BOXTAL_SENDER_STREET = '3 rue du moulin fossard';
      configValues.BOXTAL_SENDER_POSTAL_CODE = '95140';
      configValues.BOXTAL_SENDER_CITY = 'Garges-lès-Gonesse';
      configValues.BOXTAL_SENDER_PHONE = '+33782460261';
    };

    it('auto-creates shipment with resolved offer for a paid order', async () => {
      setCompleteSender();
      prismaMock.order.findUnique.mockResolvedValue({
        id: 'ord_1',
        number: 'SB2026-00001',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        shippingMethodCode: 'RELAY',
        relayPoint: { code: '26682', network: 'MONR' },
        boxtalOrderId: null,
      });
      const createSpy = jest
        .spyOn(service, 'createShipmentForOrder')
        .mockResolvedValue({ boxtalOrderId: 'BXT-AUTO-1' } as any);

      const res = await service.autoCreateShipmentForOrder('SB2026-00001');

      expect(res).toEqual({ boxtalOrderId: 'BXT-AUTO-1' });
      expect(createSpy).toHaveBeenCalledWith('SB2026-00001', {
        shippingOfferCode: 'MONR-CpourToi',
        labelType: 'PDF_A4',
      });
    });

    it('skips when disabled via BOXTAL_AUTO_CREATE=false or when boxtalOrderId already exists', async () => {
      setCompleteSender();
      const createSpy = jest.spyOn(service, 'createShipmentForOrder');

      configValues.BOXTAL_AUTO_CREATE = 'false';
      expect(await service.autoCreateShipmentForOrder('SB2026-00002')).toBeNull();
      expect(prismaMock.order.findUnique).not.toHaveBeenCalled();

      delete configValues.BOXTAL_AUTO_CREATE;
      prismaMock.order.findUnique.mockResolvedValue({
        id: 'ord_2',
        number: 'SB2026-00002',
        status: 'PREPARING',
        paymentStatus: 'PAID',
        shippingMethodCode: 'HOME',
        relayPoint: null,
        boxtalOrderId: 'EXISTING-123',
      });
      expect(await service.autoCreateShipmentForOrder('SB2026-00002')).toBeNull();
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('prevents duplicate concurrent auto-creation calls for the same order', async () => {
      setCompleteSender();
      let resolveCreate!: (val: any) => void;
      const createPromise = new Promise((resolve) => {
        resolveCreate = resolve;
      });
      prismaMock.order.findUnique.mockResolvedValue({
        id: 'ord_3',
        number: 'SB2026-00003',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        shippingMethodCode: 'HOME',
        relayPoint: null,
        boxtalOrderId: null,
      });
      const createSpy = jest
        .spyOn(service, 'createShipmentForOrder')
        .mockReturnValue(createPromise as any);

      const p1 = service.autoCreateShipmentForOrder('SB2026-00003');
      const p2 = service.autoCreateShipmentForOrder('SB2026-00003');
      await Promise.resolve();
      resolveCreate({ boxtalOrderId: 'BXT-CONC-1' });
      const [r1, r2] = await Promise.all([p1, p2]);

      expect(r1).toEqual({ boxtalOrderId: 'BXT-CONC-1' });
      expect(r2).toBeNull();
      expect(createSpy).toHaveBeenCalledTimes(1);
    });

    it('catches Boxtal errors without throwing and appends a fallback statusHistory note', async () => {
      setCompleteSender();
      prismaMock.order.findUnique.mockResolvedValue({
        id: 'ord_4',
        number: 'SB2026-00004',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        shippingMethodCode: 'HOME',
        relayPoint: null,
        boxtalOrderId: null,
      });
      jest
        .spyOn(service, 'createShipmentForOrder')
        .mockRejectedValue(new Error('Boxtal (422) : invalid address'));
      prismaMock.order.update.mockResolvedValue({});

      const res = await service.autoCreateShipmentForOrder('SB2026-00004');

      expect(res).toBeNull();
      expect(prismaMock.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { number: 'SB2026-00004' },
          data: expect.objectContaining({
            statusHistory: {
              create: expect.objectContaining({
                status: 'CONFIRMED',
                note: expect.stringContaining('Création automatique Boxtal échouée'),
              }),
            },
          }),
        }),
      );
    });

    it('uses customer-selected boxtalOfferCode when present and compatible', async () => {
      setCompleteSender();
      prismaMock.order.findUnique.mockResolvedValue({
        id: 'ord_5',
        number: 'SB2026-00005',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        shippingMethodCode: 'HOME',
        relayPoint: null,
        boxtalOrderId: null,
        boxtalOfferCode: 'POFR-ColissimoExpert',
      });
      const createSpy = jest
        .spyOn(service, 'createShipmentForOrder')
        .mockResolvedValue({ boxtalOrderId: 'BXT-CUSTOM-1' } as any);

      const res = await service.autoCreateShipmentForOrder('SB2026-00005');

      expect(res).toEqual({ boxtalOrderId: 'BXT-CUSTOM-1' });
      expect(createSpy).toHaveBeenCalledWith('SB2026-00005', {
        shippingOfferCode: 'POFR-ColissimoExpert',
        labelType: 'PDF_A4',
      });
    });
  });

  describe('parseCotationXml', () => {
    it('parses, filters return/COMPANY offers, groups RELAY vs HOME, and sorts by TTC price', () => {
      const sampleXml = `<?xml version='1.0' encoding='UTF-8'?>
        <cotation>
          <offer>
            <operator><code>CHRP</code><label>Chronopost</label></operator>
            <service><code>Chrono2ShopDirectRetour</code><label>Chrono Retour</label></service>
            <price><currency>EUR</currency><tax-exclusive>3.57</tax-exclusive><tax-inclusive>4.28</tax-inclusive></price>
            <collection><type><code>DROPOFF_POINT</code></type></collection>
            <delivery><type><code>HOME</code></type><date>2026-12-28</date></delivery>
          </offer>
          <offer>
            <operator><code>UPSE</code><label>UPS</label></operator>
            <service><code>Standard</code><label>UPS Standard</label></service>
            <price><currency>EUR</currency><tax-exclusive>50.00</tax-exclusive><tax-inclusive>60.00</tax-inclusive></price>
            <collection><type><code>COMPANY</code></type></collection>
            <delivery><type><code>HOME</code></type><date>2026-12-28</date></delivery>
          </offer>
          <offer>
            <operator><code>POFR</code><label>Colissimo</label></operator>
            <service><code>ColissimoExpert</code><label>Domicile avec signature</label></service>
            <price><currency>EUR</currency><tax-exclusive>7.64</tax-exclusive><tax-inclusive>9.17</tax-inclusive></price>
            <collection><type><code>POST_OFFICE</code></type></collection>
            <delivery><type><code>HOME</code></type><date>2026-12-26</date></delivery>
          </offer>
          <offer>
            <operator><code>POFR</code><label>Colissimo</label></operator>
            <service><code>ColissimoAccess</code><label>Domicile sans signature</label></service>
            <price><currency>EUR</currency><tax-exclusive>6.69</tax-exclusive><tax-inclusive>8.03</tax-inclusive></price>
            <collection><type><code>POST_OFFICE</code></type></collection>
            <delivery><type><code>HOME</code></type><date>2026-12-26</date></delivery>
          </offer>
          <offer>
            <operator><code>MONR</code><label>Mondial Relay</label></operator>
            <service><code>CpourToi</code><label>C.pourToi &amp; Lockers</label></service>
            <price><currency>EUR</currency><tax-exclusive>3.84</tax-exclusive><tax-inclusive>4.61</tax-inclusive></price>
            <collection><type><code>DROPOFF_POINT</code></type></collection>
            <delivery><type><code>PICKUP_POINT</code></type><date>2026-12-30</date></delivery>
          </offer>
          <offer>
            <operator><code>UNKNOWNNET</code><label>Unsupported</label></operator>
            <service><code>Relay</code><label>Relay</label></service>
            <price><currency>EUR</currency><tax-exclusive>2.00</tax-exclusive><tax-inclusive>2.40</tax-inclusive></price>
            <collection><type><code>DROPOFF_POINT</code></type></collection>
            <delivery><type><code>PICKUP_POINT</code></type><date>2026-12-30</date></delivery>
          </offer>
        </cotation>`;

      const offers = service.parseCotationXml(sampleXml);

      expect(offers.map((o) => o.code)).toEqual([
        'MONR-CpourToi',
        'POFR-ColissimoAccess',
        'POFR-ColissimoExpert',
      ]);
      expect(offers[0]).toEqual(
        expect.objectContaining({
          deliveryType: 'RELAY',
          network: 'MONR',
          serviceLabel: 'C.pourToi & Lockers',
          priceCents: 461,
          priceExclTaxCents: 384,
        }),
      );
      expect(offers[1].deliveryType).toBe('HOME');
      expect(offers[1].priceCents).toBe(803);
      expect(offers[2].priceCents).toBe(917);
    });
  });

  describe('formatPhoneE164', () => {
    it('normalizes local numbers to E.164 across FR, BE, CH, IT, CI and preserves international prefix', () => {
      expect(service.formatPhoneE164('06 12 34 56 78', 'FR')).toBe('+33612345678');
      expect(service.formatPhoneE164('0470 12 34 56', 'BE')).toBe('+32470123456');
      expect(service.formatPhoneE164('079 123 45 67', 'CH')).toBe('+41791234567');
      expect(service.formatPhoneE164('02 12345678', 'IT')).toBe('+390212345678');
      expect(service.formatPhoneE164('0701020304', 'CI')).toBe('+2250701020304');
      expect(service.formatPhoneE164('+32470123456', 'BE')).toBe('+32470123456');
      expect(service.formatPhoneE164('0032470123456', 'BE')).toBe('+32470123456');
    });
  });
});
