import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RawBodyRequest } from '@nestjs/common/interfaces';
import { OrderStatus } from '@prisma/client';
import * as crypto from 'crypto';
import { Request } from 'express';
import { MailService } from '../mail/mail.service';
import { serializeOrderDetail } from '../common/utils/serializers';
import { PrismaService } from '../prisma/prisma.service';
import {
  BOXTAL_BASE_URLS,
  BOXTAL_DEFAULT_NETWORKS,
  BOXTAL_NETWORK_ALIASES,
  BOXTAL_NETWORK_DEFAULT_OFFER,
  BOXTAL_NETWORK_LABELS,
  BOXTAL_OFFER_PRESETS,
} from './boxtal.constants';
import { CreateBoxtalShipmentDto } from './dto/boxtal.dto';

export interface NormalizedRelayPoint {
  id: string;
  code: string;
  name: string;
  address: string;
  postalCode: string;
  city: string;
  country?: string;
  network?: string;
  carrierLabel?: string;
  distanceMeters?: number;
  latitude?: number;
  longitude?: number;
  hours?: string;
}

export interface BoxtalShippingOffer {
  code: string;
  operatorCode: string;
  carrierLabel: string;
  serviceLabel: string;
  deliveryType: 'HOME' | 'RELAY';
  network?: string;
  priceCents: number;
  priceExclTaxCents: number;
  estimatedDeliveryDate?: string | null;
  delayLabel: string;
}

const COUNTRY_CALLING_CODES: Record<string, string> = {
  FR: '+33',
  BE: '+32',
  CH: '+41',
  LU: '+352',
  DE: '+49',
  ES: '+34',
  IT: '+39',
  NL: '+31',
  AT: '+43',
  PT: '+351',
  GB: '+44',
  IE: '+353',
  DK: '+45',
  SE: '+46',
  NO: '+47',
  PL: '+48',
  CI: '+225',
};

const KEEP_LEADING_ZERO_COUNTRIES = new Set(['IT', 'CI']);

const SUPPORTED_RELAY_NETWORKS = new Set([
  'MONR',
  'POFR',
  'CHRP',
  'COPR',
  'SOGP',
  'UPSE',
]);

const WEEKDAY_FR: Record<string, string> = {
  MONDAY: 'Lun',
  TUESDAY: 'Mar',
  WEDNESDAY: 'Mer',
  THURSDAY: 'Jeu',
  FRIDAY: 'Ven',
  SATURDAY: 'Sam',
  SUNDAY: 'Dim',
};

const SHIPPED_TRACKING_STATES = new Set([
  'SHIPPED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'READY_FOR_PICKUP',
  'PICKED_UP',
]);

@Injectable()
export class BoxtalService {
  private readonly logger = new Logger(BoxtalService.name);
  private cachedToken: { value: string; expiresAt: number } | null = null;
  private cachedContentCategory: { id: string; description: string } | null =
    null;
  private readonly autoCreatingOrders = new Set<string>();
  private readonly quoteCache = new Map<
    string,
    { expiresAt: number; offers: BoxtalShippingOffer[] }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  private getEnvMode(): 'prod' | 'test' {
    const raw = (this.config.get<string>('BOXTAL_ENV') || 'test')
      .trim()
      .toLowerCase();
    return raw === 'prod' || raw === 'production' ? 'prod' : 'test';
  }

  getBaseUrl(): string {
    return BOXTAL_BASE_URLS[this.getEnvMode()];
  }

  isConfigured(): boolean {
    return Boolean(
      this.config.get<string>('BOXTAL_ACCESS_KEY')?.trim() &&
        this.config.get<string>('BOXTAL_SECRET_KEY')?.trim(),
    );
  }

  private getSenderConfig() {
    const firstName =
      this.config.get<string>('BOXTAL_SENDER_FIRSTNAME')?.trim() || '';
    const lastName =
      this.config.get<string>('BOXTAL_SENDER_LASTNAME')?.trim() || '';
    const company =
      this.config.get<string>('BOXTAL_SENDER_COMPANY')?.trim() ||
      'Saniya Beauty';
    const street =
      this.config.get<string>('BOXTAL_SENDER_STREET')?.trim() || '';
    const postalCode =
      this.config.get<string>('BOXTAL_SENDER_POSTAL_CODE')?.trim() || '';
    const city = this.config.get<string>('BOXTAL_SENDER_CITY')?.trim() || '';
    const country =
      this.config.get<string>('BOXTAL_SENDER_COUNTRY')?.trim().toUpperCase() ||
      'FR';
    const phone = this.config.get<string>('BOXTAL_SENDER_PHONE')?.trim() || '';
    const email =
      this.config.get<string>('BOXTAL_SENDER_EMAIL')?.trim() ||
      'contact@saniyabeauty.com';

    const missing: string[] = [];
    if (!firstName) missing.push('BOXTAL_SENDER_FIRSTNAME');
    if (!lastName) missing.push('BOXTAL_SENDER_LASTNAME');
    if (!street) missing.push('BOXTAL_SENDER_STREET');
    if (!postalCode) missing.push('BOXTAL_SENDER_POSTAL_CODE');
    if (!city) missing.push('BOXTAL_SENDER_CITY');
    if (!phone) missing.push('BOXTAL_SENDER_PHONE');

    return {
      company: company.slice(0, 35),
      firstName,
      lastName,
      street,
      postalCode,
      city,
      country,
      phone,
      email,
      missing,
      isComplete: missing.length === 0,
    };
  }

  getStatus() {
    const sender = this.getSenderConfig();
    return {
      configured: this.isConfigured(),
      env: this.getEnvMode(),
      baseUrl: this.getBaseUrl(),
      senderConfigured: sender.isComplete,
      missingSenderVars: sender.missing,
      webhookConfigured: Boolean(
        this.config.get<string>('BOXTAL_WEBHOOK_SECRET')?.trim(),
      ),
      offers: BOXTAL_OFFER_PRESETS,
    };
  }

  async getAccessToken(): Promise<string> {
    if (!this.isConfigured()) {
      throw new BadRequestException(
        'Les clés API Boxtal ne sont pas encore configurées.',
      );
    }

    const now = Date.now();
    if (this.cachedToken && now < this.cachedToken.expiresAt - 60_000) {
      return this.cachedToken.value;
    }

    const accessKey = this.config.get<string>('BOXTAL_ACCESS_KEY')!.trim();
    const secretKey = this.config.get<string>('BOXTAL_SECRET_KEY')!.trim();
    const basicAuth = Buffer.from(`${accessKey}:${secretKey}`).toString(
      'base64',
    );

    const res = await fetch(`${this.getBaseUrl()}/iam/account-app/token`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${basicAuth}`,
      },
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      this.logger.error(
        `Boxtal token error HTTP ${res.status}: ${txt.slice(0, 300)}`,
      );
      throw new BadRequestException(
        `Authentification Boxtal refusée (HTTP ${res.status}). Vérifiez vos clés API.`,
      );
    }

    const data = (await res.json()) as {
      accessToken?: string;
      expiresIn?: number;
    };
    if (!data.accessToken) {
      throw new BadRequestException('Réponse de jeton Boxtal invalide.');
    }

    const ttlMs = Math.max(60, Number(data.expiresIn || 3600)) * 1000;
    this.cachedToken = {
      value: data.accessToken,
      expiresAt: now + ttlMs,
    };
    return data.accessToken;
  }

  private async requestJson<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const token = await this.getAccessToken();
    const res = await fetch(`${this.getBaseUrl()}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.headers || {}),
      },
    });

    const text = await res.text();
    const parsed = text ? JSON.parse(text) : null;

    if (!res.ok) {
      const apiMsg = this.extractBoxtalError(parsed, res.status);
      throw new BadRequestException(apiMsg);
    }

    return parsed as T;
  }

  private extractBoxtalError(payload: any, status: number): string {
    if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
      const messages = payload.errors
        .map((e: any) => {
          const base = e?.message || e?.code;
          if (!base) return null;
          if (Array.isArray(e?.parameters) && e.parameters.length > 0) {
            const details = e.parameters
              .map((p: any) => {
                const field = p?.field ? `${p.field}: ` : '';
                const val = p?.value || p?.message || p?.code || '';
                return `${field}${val}`.trim();
              })
              .filter(Boolean);
            if (details.length > 0) {
              return `${base} (${details.join(', ')})`;
            }
          }
          return base;
        })
        .filter(Boolean);
      if (messages.length > 0) {
        return `Boxtal (${status}) : ${messages.join(' ; ')}`;
      }
    }
    if (payload?.message) {
      return `Boxtal (${status}) : ${payload.message}`;
    }
    return `Erreur API Boxtal (HTTP ${status}).`;
  }

  private splitStreet(line: string): { number?: string; street: string } {
    const clean = line.trim();
    const match = clean.match(/^(\d+\s*(?:bis|ter|quater|[a-zA-Z])?)\s+(.+)$/i);
    if (match) {
      return { number: match[1].trim(), street: match[2].trim() };
    }
    return { street: clean };
  }

  formatPhoneE164(phone: string, country = 'FR'): string {
    const cleaned = phone.replace(/[^\d+]/g, '');
    if (!cleaned) return '+33600000000';
    if (cleaned.startsWith('+')) return cleaned;
    if (cleaned.startsWith('00')) return `+${cleaned.slice(2)}`;
    const code = (country || 'FR').trim().toUpperCase();
    const dial = COUNTRY_CALLING_CODES[code] || '+33';
    if (KEEP_LEADING_ZERO_COUNTRIES.has(code)) {
      return `${dial}${cleaned}`;
    }
    if (cleaned.startsWith('0')) {
      return `${dial}${cleaned.slice(1)}`;
    }
    if (cleaned.length >= 6) {
      return `${dial}${cleaned}`;
    }
    return '+33600000000';
  }

  formatOpeningDays(openingDays?: any): string | undefined {
    if (!openingDays) return undefined;

    const parts: string[] = [];
    if (Array.isArray(openingDays)) {
      for (const day of openingDays) {
        const label = WEEKDAY_FR[String(day?.weekday || '').toUpperCase()];
        const periods = Array.isArray(day?.openingPeriods)
          ? day.openingPeriods
          : [];
        if (!label || periods.length === 0) continue;
        const ranges = periods
          .map((p: any) => `${p.openingTime}-${p.closingTime}`)
          .join(' / ');
        parts.push(`${label} ${ranges}`);
      }
    } else if (typeof openingDays === 'object') {
      const order = [
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
        'SUNDAY',
      ];
      for (const dayKey of order) {
        const periods = Array.isArray(openingDays[dayKey])
          ? openingDays[dayKey]
          : [];
        const label = WEEKDAY_FR[dayKey];
        if (!label || periods.length === 0) continue;
        const ranges = periods
          .map((p: any) => `${p.openingTime}-${p.closingTime}`)
          .join(' / ');
        parts.push(`${label} ${ranges}`);
      }
    }
    return parts.length > 0 ? parts.slice(0, 3).join(' • ') : undefined;
  }

  normalizeParcelPoint(raw: any): NormalizedRelayPoint | null {
    const pp = raw?.parcelPoint ?? raw;
    if (!pp || !pp.code) return null;
    if (pp.status && String(pp.status).toUpperCase() !== 'AVAILABLE') {
      return null;
    }

    const loc = pp.location ?? {};
    const streetParts = [loc.number, loc.street].filter(Boolean).join(' ').trim();
    const address =
      streetParts ||
      [loc.address, loc.street].filter(Boolean).join(' ').trim() ||
      '';
    const network = pp.network ? String(pp.network).toUpperCase() : undefined;
    const distanceRaw =
      typeof raw?.distanceFromSearchLocation === 'number'
        ? raw.distanceFromSearchLocation
        : typeof pp.distanceFromSearchLocation === 'number'
          ? pp.distanceFromSearchLocation
          : undefined;

    return {
      id: String(pp.code),
      code: String(pp.code),
      name: String(pp.name || 'Point Relais'),
      address,
      postalCode: String(loc.zipCode || loc.postalCode || ''),
      city: String(loc.city || ''),
      country: String(loc.country || loc.countryIsoCode || 'FR'),
      network,
      carrierLabel: network
        ? BOXTAL_NETWORK_LABELS[network] || network
        : undefined,
      distanceMeters: distanceRaw !== undefined ? Math.round(distanceRaw) : undefined,
      latitude: loc.position?.latitude,
      longitude: loc.position?.longitude,
      hours: this.formatOpeningDays(pp.openingDays),
    };
  }

  async searchParcelPoints(params: {
    postalCode?: string;
    city?: string;
    street?: string;
    countryIsoCode?: string;
    networks?: string[];
  }): Promise<NormalizedRelayPoint[]> {
    const postalCode = (params.postalCode || '75012').trim();
    const countryIsoCode = (params.countryIsoCode || 'FR').trim().toUpperCase();
    const rawNetworks =
      params.networks && params.networks.length > 0
        ? params.networks
        : [...BOXTAL_DEFAULT_NETWORKS];
    const networks = Array.from(
      new Set(
        rawNetworks
          .map((n) => n.trim().toUpperCase())
          .map((n) => BOXTAL_NETWORK_ALIASES[n] || n)
          .filter(Boolean),
      ),
    );

    const search = new URLSearchParams();
    search.set('postalCode', postalCode);
    search.set('countryIsoCode', countryIsoCode);
    if (params.city?.trim()) search.set('city', params.city.trim());
    if (params.street?.trim()) search.set('street', params.street.trim());
    for (const net of networks) {
      if (net.trim()) search.append('searchNetworks', net.trim());
    }

    const res = await this.requestJson<any>(
      `/shipping/v3.1/parcel-point?${search.toString()}`,
    );

    const list: any[] = Array.isArray(res)
      ? res
      : Array.isArray(res?.content)
        ? res.content
        : Array.isArray(res?.parcelPoints)
          ? res.parcelPoints
          : [];

    const normalized = list
      .map((item) => this.normalizeParcelPoint(item))
      .filter((pt): pt is NormalizedRelayPoint => Boolean(pt));

    return normalized.slice(0, 15);
  }

  async resolveContentCategory(): Promise<{ id: string; description: string }> {
    const configuredId = this.config
      .get<string>('BOXTAL_CONTENT_CATEGORY_ID')
      ?.trim();
    if (configuredId) {
      return {
        id: configuredId,
        description: 'Soins cosmétiques naturels Saniya Beauty',
      };
    }

    if (this.cachedContentCategory) {
      return this.cachedContentCategory;
    }

    const data = await this.requestJson<any>(
      '/shipping/v3.1/content-category?language=fr',
    );
    const list: any[] = Array.isArray(data?.content)
      ? data.content
      : Array.isArray(data)
        ? data
        : [];

    const match =
      list.find((c) =>
        /cosm|beaut|soin|hygi|parfum/i.test(String(c?.label || '')),
      ) || list[0];

    if (!match?.id) {
      throw new BadRequestException(
        'Impossible de déterminer la catégorie de contenu Boxtal.',
      );
    }

    this.cachedContentCategory = {
      id: String(match.id),
      description: String(match.label || 'Produits cosmétiques'),
    };
    return this.cachedContentCategory;
  }

  private decodeXmlEntities(raw: string): string {
    return raw
      .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16)),
      )
      .replace(/&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  private extractXmlTag(block: string, tag: string): string {
    const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`));
    return match ? this.decodeXmlEntities(match[1]).trim() : '';
  }

  private formatEstimatedDelayFr(isoDate?: string | null): string {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) {
      return '2 à 5 jours ouvrés';
    }
    const parsed = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
      return '2 à 5 jours ouvrés';
    }
    const formatted = parsed.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
    return `Livraison estimée le ${formatted}`;
  }

  parseCotationXml(xml: string): BoxtalShippingOffer[] {
    if (!xml || typeof xml !== 'string') return [];

    const rawOffers: Array<
      BoxtalShippingOffer & { collectionType: string }
    > = [];
    const seen = new Set<string>();

    for (const match of xml.matchAll(/<offer>([\s\S]*?)<\/offer>/g)) {
      const block = match[1];
      const opBlock = this.extractXmlTag(block, 'operator');
      const srvBlock = this.extractXmlTag(block, 'service');
      const priceBlock = this.extractXmlTag(block, 'price');
      const delBlock = this.extractXmlTag(block, 'delivery');
      const colBlock = this.extractXmlTag(block, 'collection');

      const operatorCode = this.extractXmlTag(opBlock, 'code').toUpperCase();
      const operatorLabel = this.extractXmlTag(opBlock, 'label') || operatorCode;
      const serviceCode = this.extractXmlTag(srvBlock, 'code');
      const serviceLabel = this.extractXmlTag(srvBlock, 'label') || serviceCode;
      if (!operatorCode || !serviceCode) continue;

      if (/retour|return/i.test(`${serviceCode} ${serviceLabel}`)) {
        continue;
      }

      const code = `${operatorCode}-${serviceCode}`;
      if (seen.has(code)) continue;

      const ttcRaw = parseFloat(this.extractXmlTag(priceBlock, 'tax-inclusive'));
      const htRaw = parseFloat(this.extractXmlTag(priceBlock, 'tax-exclusive'));
      const priceCents = Number.isFinite(ttcRaw) ? Math.round(ttcRaw * 100) : 0;
      if (priceCents <= 0) continue;
      const priceExclTaxCents = Number.isFinite(htRaw)
        ? Math.round(htRaw * 100)
        : priceCents;

      const delTypeBlock = this.extractXmlTag(delBlock, 'type');
      const delTypeCode = this.extractXmlTag(delTypeBlock, 'code').toUpperCase();
      const deliveryType: 'HOME' | 'RELAY' =
        delTypeCode === 'PICKUP_POINT' ? 'RELAY' : 'HOME';

      const colTypeBlock = this.extractXmlTag(colBlock, 'type');
      const collectionType = this.extractXmlTag(colTypeBlock, 'code').toUpperCase();

      const estimatedDeliveryDate = this.extractXmlTag(delBlock, 'date') || null;
      const normalizedNetwork =
        BOXTAL_NETWORK_ALIASES[operatorCode] || operatorCode;

      if (deliveryType === 'RELAY' && !SUPPORTED_RELAY_NETWORKS.has(normalizedNetwork)) {
        continue;
      }

      seen.add(code);
      rawOffers.push({
        code,
        operatorCode,
        carrierLabel:
          deliveryType === 'RELAY'
            ? BOXTAL_NETWORK_LABELS[normalizedNetwork] || operatorLabel
            : operatorLabel,
        serviceLabel,
        deliveryType,
        ...(deliveryType === 'RELAY' ? { network: normalizedNetwork } : {}),
        priceCents,
        priceExclTaxCents,
        estimatedDeliveryDate,
        delayLabel: this.formatEstimatedDelayFr(estimatedDeliveryDate),
        collectionType,
      });
    }

    const finalize = (deliveryType: 'HOME' | 'RELAY'): BoxtalShippingOffer[] => {
      const group = rawOffers.filter((o) => o.deliveryType === deliveryType);
      const nonCompany = group.filter((o) => o.collectionType !== 'COMPANY');
      const picked = nonCompany.length > 0 ? nonCompany : group;
      return picked
        .sort((a, b) => a.priceCents - b.priceCents)
        .slice(0, 5)
        .map(({ collectionType: _ignored, ...offer }) => offer);
    };

    return [...finalize('RELAY'), ...finalize('HOME')];
  }

  async getShippingQuotes(params: {
    country: string;
    postalCode: string;
    city?: string;
    itemCount?: number;
  }): Promise<BoxtalShippingOffer[]> {
    const country = (params.country || 'FR').trim().toUpperCase();
    const postalCode = (params.postalCode || '').trim();
    const city = (params.city || '').trim();
    if (!this.isConfigured() || !this.getSenderConfig().isComplete) {
      return [];
    }
    if (postalCode.length < 4) {
      return [];
    }

    const sender = this.getSenderConfig();
    const qty = Math.max(1, Math.round(params.itemCount ?? 1));
    const weightKg = Number(Math.max(0.3, 0.15 + qty * 0.28).toFixed(2));
    const cacheKey = `${this.getEnvMode()}|${country}|${postalCode}|${city.toLowerCase()}|${weightKg}`;
    const now = Date.now();
    const cached = this.quoteCache.get(cacheKey);
    if (cached && now < cached.expiresAt) {
      return cached.offers;
    }

    try {
      const accessKey = this.config.get<string>('BOXTAL_ACCESS_KEY')!.trim();
      const secretKey = this.config.get<string>('BOXTAL_SECRET_KEY')!.trim();
      const basicAuth = Buffer.from(`${accessKey}:${secretKey}`).toString(
        'base64',
      );
      const qs = new URLSearchParams({
        'expediteur.pays': sender.country,
        'expediteur.code_postal': sender.postalCode,
        'expediteur.ville': sender.city,
        'expediteur.type': 'entreprise',
        'destinataire.pays': country,
        'destinataire.code_postal': postalCode,
        ...(city ? { 'destinataire.ville': city } : {}),
        'destinataire.type': 'particulier',
        'colis_1.poids': String(weightKg),
        'colis_1.longueur': '22',
        'colis_1.largeur': '16',
        'colis_1.hauteur': '10',
        code_contenu: '30100',
      });

      const res = await fetch(
        `${this.getBaseUrl()}/api/v1/cotation?${qs.toString()}`,
        {
          headers: {
            Accept: 'application/xml',
            Authorization: `Basic ${basicAuth}`,
          },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!res.ok) {
        this.logger.warn(`Boxtal cotation HTTP ${res.status}`);
        return [];
      }
      const xml = await res.text();
      const offers = this.parseCotationXml(xml);

      if (this.quoteCache.size >= 200) {
        const oldestKey = this.quoteCache.keys().next().value;
        if (oldestKey) this.quoteCache.delete(oldestKey);
      }
      this.quoteCache.set(cacheKey, {
        expiresAt: now + 10 * 60 * 1000,
        offers,
      });
      return offers;
    } catch (err) {
      this.logger.warn(
        `Erreur cotation Boxtal: ${err instanceof Error ? err.message : String(err)}`,
      );
      return [];
    }
  }

  isAutoCreateEnabled(): boolean {
    const raw = (this.config.get<string>('BOXTAL_AUTO_CREATE') || '')
      .trim()
      .toLowerCase();
    if (raw === 'false' || raw === '0') {
      return false;
    }
    return this.isConfigured() && this.getSenderConfig().isComplete;
  }

  resolveDefaultOfferForOrder(order: {
    shippingMethodCode: string;
    relayPoint?: any;
  }): string {
    if (order.shippingMethodCode?.trim().toUpperCase() === 'RELAY') {
      const network = String(order.relayPoint?.network || '')
        .trim()
        .toUpperCase();
      return (
        BOXTAL_NETWORK_DEFAULT_OFFER[network] ||
        this.config.get<string>('BOXTAL_DEFAULT_RELAY_OFFER')?.trim() ||
        'MONR-CpourToi'
      );
    }
    return (
      this.config.get<string>('BOXTAL_DEFAULT_HOME_OFFER')?.trim() ||
      'POFR-ColissimoAccess'
    );
  }

  async autoCreateShipmentForOrder(orderNumber: string) {
    const cleanNumber = orderNumber.trim();
    if (!cleanNumber || !this.isAutoCreateEnabled()) {
      return null;
    }
    if (this.autoCreatingOrders.has(cleanNumber)) {
      return null;
    }

    this.autoCreatingOrders.add(cleanNumber);
    try {
      const order = await this.prisma.order.findUnique({
        where: { number: cleanNumber },
        select: {
          id: true,
          number: true,
          status: true,
          paymentStatus: true,
          shippingMethodCode: true,
          relayPoint: true,
          boxtalOrderId: true,
          boxtalOfferCode: true,
        },
      });
      if (
        !order ||
        order.boxtalOrderId ||
        order.paymentStatus !== 'PAID'
      ) {
        return null;
      }

      const relay = (order.relayPoint as Record<string, any> | null) || null;
      const isRelay = order.shippingMethodCode?.trim().toUpperCase() === 'RELAY';
      if (isRelay && !relay?.code && !relay?.id) {
        this.logger.warn(
          `Création automatique Boxtal ignorée pour ${order.number} : point relais manquant.`,
        );
        return null;
      }

      const customerOffer = order.boxtalOfferCode?.trim() || '';
      let shippingOfferCode = this.resolveDefaultOfferForOrder(order);
      if (customerOffer) {
        if (isRelay) {
          const offerPrefix = customerOffer.split('-')[0].toUpperCase();
          const offerNet = BOXTAL_NETWORK_ALIASES[offerPrefix] || offerPrefix;
          const relayNetRaw = String(relay?.network || '').trim().toUpperCase();
          const relayNet = BOXTAL_NETWORK_ALIASES[relayNetRaw] || relayNetRaw;
          if (!relayNet || offerNet === relayNet) {
            shippingOfferCode = customerOffer;
          }
        } else {
          shippingOfferCode = customerOffer;
        }
      }
      const labelType =
        this.config.get<string>('BOXTAL_DEFAULT_LABEL_TYPE')?.trim() ===
        'PDF_10x15'
          ? 'PDF_10x15'
          : 'PDF_A4';

      const created = await this.createShipmentForOrder(order.number, {
        shippingOfferCode,
        labelType,
      });
      this.logger.log(
        `Expédition Boxtal auto-créée pour ${order.number} (${shippingOfferCode} -> ${created.boxtalOrderId})`,
      );
      return created;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Création automatique Boxtal échouée pour ${cleanNumber}: ${msg}`,
      );
      await this.prisma.order
        .update({
          where: { number: cleanNumber },
          data: {
            statusHistory: {
              create: {
                status: OrderStatus.CONFIRMED,
                note: `Création automatique Boxtal échouée (${msg.slice(0, 220)}) — création manuelle possible dans l'admin.`,
              },
            },
          },
        })
        .catch(() => null);
      return null;
    } finally {
      this.autoCreatingOrders.delete(cleanNumber);
    }
  }

  async createShipmentForOrder(
    orderNumber: string,
    dto: CreateBoxtalShipmentDto,
  ) {
    if (!this.isConfigured()) {
      throw new BadRequestException(
        'Boxtal API v3 non configuré. Renseignez BOXTAL_ACCESS_KEY et BOXTAL_SECRET_KEY sur le serveur.',
      );
    }

    const sender = this.getSenderConfig();
    if (!sender.isComplete) {
      throw new BadRequestException(
        `Adresse expéditeur Boxtal incomplète (${sender.missing.join(', ')}).`,
      );
    }

    const order = await this.prisma.order.findUnique({
      where: { number: orderNumber.trim() },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }
    if (order.boxtalOrderId) {
      throw new BadRequestException(
        `Une expédition Boxtal existe déjà pour cette commande (${order.boxtalOrderId}).`,
      );
    }

    const addr = order.shippingAddress as Record<string, any>;
    const relay = (order.relayPoint as Record<string, any> | null) || null;
    const pickupPointCode =
      dto.pickupPointCode?.trim() ||
      (order.shippingMethodCode === 'RELAY'
        ? String(relay?.code || relay?.id || '')
        : '');

    const totalQty = order.items.reduce((acc, it) => acc + it.quantity, 0);
    const weightKg = Number(
      (dto.weightKg ?? Math.max(0.3, 0.15 + totalQty * 0.28)).toFixed(2),
    );
    const lengthCm = Math.round(dto.lengthCm ?? 22);
    const widthCm = Math.round(dto.widthCm ?? 16);
    const heightCm = Math.round(dto.heightCm ?? 10);

    const category = await this.resolveContentCategory();
    const senderStreet = this.splitStreet(sender.street);
    const recipientStreet = this.splitStreet(
      [addr.line1, addr.line2].filter(Boolean).join(' '),
    );
    const recipientCountry = String(addr.country || 'FR').toUpperCase();

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const payload: Record<string, any> = {
      insured: Boolean(dto.insured),
      shippingOfferCode: dto.shippingOfferCode.trim(),
      labelType: dto.labelType || 'PDF_A4',
      expectedTakingOverDate: tomorrow,
      shipment: {
        externalId: order.number,
        packages: [
          {
            type: 'PARCEL',
            value: {
              value: Number((order.totalCents / 100).toFixed(2)),
              currency: 'EUR',
            },
            length: lengthCm,
            width: widthCm,
            height: heightCm,
            weight: weightKg,
            content: {
              id: category.id,
              description: category.description,
            },
            stackable: true,
            externalId: order.number,
          },
        ],
        fromAddress: {
          type: 'BUSINESS',
          contact: {
            email: sender.email,
            phone: this.formatPhoneE164(sender.phone, sender.country),
            company: sender.company,
            firstName: sender.firstName,
            lastName: sender.lastName,
          },
          location: {
            ...(senderStreet.number ? { number: senderStreet.number } : {}),
            street: senderStreet.street,
            postalCode: sender.postalCode,
            city: sender.city,
            countryIsoCode: sender.country,
          },
        },
        returnAddress: {
          type: 'BUSINESS',
          contact: {
            email: sender.email,
            phone: this.formatPhoneE164(sender.phone, sender.country),
            company: sender.company,
            firstName: sender.firstName,
            lastName: sender.lastName,
          },
          location: {
            ...(senderStreet.number ? { number: senderStreet.number } : {}),
            street: senderStreet.street,
            postalCode: sender.postalCode,
            city: sender.city,
            countryIsoCode: sender.country,
          },
        },
        toAddress: {
          type: 'RESIDENTIAL',
          contact: {
            email: order.email,
            phone: this.formatPhoneE164(
              addr.phone || order.phone,
              recipientCountry,
            ),
            firstName: String(addr.firstName || ''),
            lastName: String(addr.lastName || ''),
          },
          location: {
            ...(recipientStreet.number
              ? { number: recipientStreet.number }
              : {}),
            street: recipientStreet.street,
            postalCode: String(addr.postalCode || ''),
            city: String(addr.city || ''),
            countryIsoCode: recipientCountry,
          },
        },
        ...(pickupPointCode ? { pickupPointCode } : {}),
      },
    };

    const created = await this.requestJson<any>(
      '/shipping/v3.1/shipping-order',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );

    const boxtalOrderId = String(
      created?.content?.id || created?.id || '',
    ).trim();
    if (!boxtalOrderId) {
      throw new BadRequestException(
        'Identifiant Boxtal manquant dans la réponse de création.',
      );
    }

    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        boxtalOrderId,
        boxtalOfferCode: dto.shippingOfferCode.trim(),
        boxtalTrackingStatus: String(
          created?.content?.status || created?.status || 'ANNOUNCED',
        ),
        status:
          order.status === OrderStatus.CONFIRMED
            ? OrderStatus.PREPARING
            : order.status,
        statusHistory: {
          create: {
            status:
              order.status === OrderStatus.CONFIRMED
                ? OrderStatus.PREPARING
                : order.status,
            note: `Expédition Boxtal créée (${dto.shippingOfferCode.trim()} — ${boxtalOrderId})`,
          },
        },
      },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });

    // Tentative immédiate non bloquante pour récupérer l'étiquette/suivi
    try {
      return await this.syncOrderFromBoxtal(updated.number);
    } catch {
      return serializeOrderDetail(updated);
    }
  }

  async syncOrderFromBoxtal(orderNumber: string) {
    if (!this.isConfigured()) {
      throw new BadRequestException('Boxtal API v3 non configuré.');
    }

    const order = await this.prisma.order.findUnique({
      where: { number: orderNumber.trim() },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order || !order.boxtalOrderId) {
      throw new NotFoundException(
        'Aucune expédition Boxtal associée à cette commande.',
      );
    }

    const [docsRes, trackRes] = await Promise.allSettled([
      this.requestJson<any>(
        `/shipping/v3.1/shipping-order/${encodeURIComponent(order.boxtalOrderId)}/shipping-document`,
      ),
      this.requestJson<any>(
        `/shipping/v3.1/shipping-order/${encodeURIComponent(order.boxtalOrderId)}/tracking`,
      ),
    ]);

    let labelUrl = order.boxtalLabelUrl;
    if (docsRes.status === 'fulfilled' && docsRes.value) {
      const docs: any[] = Array.isArray(docsRes.value?.content)
        ? docsRes.value.content
        : Array.isArray(docsRes.value)
          ? docsRes.value
          : [];
      const labelDoc =
        docs.find((d) => /label|etiquette/i.test(String(d?.type || ''))) ||
        docs[0];
      if (labelDoc?.url || labelDoc?.downloadUrl) {
        labelUrl = String(labelDoc.url || labelDoc.downloadUrl);
      }
    }

    let trackingNumber = order.trackingNumber;
    let trackingUrl = order.boxtalTrackingUrl;
    let trackingStatus = order.boxtalTrackingStatus;

    if (trackRes.status === 'fulfilled' && trackRes.value) {
      const trPayload = trackRes.value?.content ?? trackRes.value;
      const pkg = Array.isArray(trPayload?.packageTracking)
        ? trPayload.packageTracking[0]
        : Array.isArray(trPayload)
          ? trPayload[0]
          : trPayload;

      if (pkg?.trackingNumber) trackingNumber = String(pkg.trackingNumber);
      if (pkg?.trackingUrl) trackingUrl = String(pkg.trackingUrl);
      if (pkg?.status || trPayload?.status) {
        trackingStatus = String(pkg?.status || trPayload?.status).toUpperCase();
      }
    }

    return this.applyBoxtalTrackingState(order.id, {
      labelUrl,
      trackingNumber,
      trackingUrl,
      trackingStatus,
    });
  }

  async getLabelForOrder(orderNumber: string) {
    const order = await this.prisma.order.findUnique({
      where: { number: orderNumber.trim() },
    });
    if (!order || !order.boxtalOrderId) {
      throw new NotFoundException(
        'Aucune expédition Boxtal associée à cette commande.',
      );
    }

    if (!order.boxtalLabelUrl && this.isConfigured()) {
      const synced = await this.syncOrderFromBoxtal(order.number);
      return {
        boxtalOrderId: order.boxtalOrderId,
        labelUrl: synced.boxtalLabelUrl,
        trackingNumber: synced.trackingNumber,
      };
    }

    return {
      boxtalOrderId: order.boxtalOrderId,
      labelUrl: order.boxtalLabelUrl,
      trackingNumber: order.trackingNumber,
    };
  }

  private async applyBoxtalTrackingState(
    orderId: string,
    patch: {
      labelUrl?: string | null;
      trackingNumber?: string | null;
      trackingUrl?: string | null;
      trackingStatus?: string | null;
    },
  ) {
    const existing = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!existing) {
      throw new NotFoundException('Commande introuvable.');
    }

    const normalizedBoxtalStatus = patch.trackingStatus?.toUpperCase() || null;
    let nextOrderStatus = existing.status;
    let shippedAt = existing.shippedAt;
    let deliveredAt = existing.deliveredAt;
    let statusNote: string | null = null;

    if (
      normalizedBoxtalStatus === 'DELIVERED' &&
      existing.status !== OrderStatus.DELIVERED &&
      existing.status !== OrderStatus.CANCELLED
    ) {
      nextOrderStatus = OrderStatus.DELIVERED;
      deliveredAt = deliveredAt ?? new Date();
      shippedAt = shippedAt ?? deliveredAt;
      statusNote = 'Colis livré (suivi Boxtal)';
    } else if (
      normalizedBoxtalStatus &&
      SHIPPED_TRACKING_STATES.has(normalizedBoxtalStatus) &&
      (existing.status === OrderStatus.CONFIRMED ||
        existing.status === OrderStatus.PREPARING)
    ) {
      nextOrderStatus = OrderStatus.SHIPPED;
      shippedAt = shippedAt ?? new Date();
      statusNote = patch.trackingNumber
        ? `Colis expédié via Boxtal (${patch.trackingNumber})`
        : 'Colis pris en charge par le transporteur (Boxtal)';
    }

    const updated = await this.prisma.order.update({
      where: { id: existing.id },
      data: {
        boxtalLabelUrl: patch.labelUrl ?? existing.boxtalLabelUrl,
        trackingNumber: patch.trackingNumber ?? existing.trackingNumber,
        boxtalTrackingUrl: patch.trackingUrl ?? existing.boxtalTrackingUrl,
        boxtalTrackingStatus:
          normalizedBoxtalStatus ?? existing.boxtalTrackingStatus,
        status: nextOrderStatus,
        shippedAt,
        deliveredAt,
        ...(statusNote
          ? {
              statusHistory: {
                create: { status: nextOrderStatus, note: statusNote },
              },
            }
          : {}),
      },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (nextOrderStatus !== existing.status) {
      if (nextOrderStatus === OrderStatus.SHIPPED) {
        await this.mail
          .sendOrderShipped(updated, statusNote || undefined)
          .catch((e) => this.logger.warn(`Mail shipped error: ${e}`));
      } else if (nextOrderStatus === OrderStatus.DELIVERED) {
        await this.mail
          .sendOrderDelivered(updated)
          .catch((e) => this.logger.warn(`Mail delivered error: ${e}`));
      }
    }

    return serializeOrderDetail(updated);
  }

  verifyWebhookSignature(rawBody: Buffer, signature?: string): boolean {
    const secret = this.config.get<string>('BOXTAL_WEBHOOK_SECRET')?.trim();
    if (!secret) {
      return true;
    }
    if (!signature || !rawBody) {
      return false;
    }
    const provided = signature.trim().replace(/^sha256=/i, '');
    const expected = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    const providedBuf = Buffer.from(provided, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (providedBuf.length !== expectedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(providedBuf, expectedBuf);
  }

  async handleWebhook(req: RawBodyRequest<Request>, signature?: string) {
    if (
      this.config.get<string>('BOXTAL_WEBHOOK_SECRET')?.trim() &&
      (!req.rawBody || !this.verifyWebhookSignature(req.rawBody, signature))
    ) {
      throw new BadRequestException('Signature Boxtal invalide ou manquante.');
    }

    const body = (req.body || {}) as Record<string, any>;
    const payload = body.payload || body.content || body;
    const shippingOrderId = String(
      payload?.shippingOrderId || body?.shippingOrderId || payload?.id || '',
    ).trim();
    const externalId = String(payload?.externalId || body?.externalId || '').trim();
    const eventType = String(
      body?.event || body?.type || body?.eventType || '',
    ).toUpperCase();

    let order = shippingOrderId
      ? await this.prisma.order.findUnique({
          where: { boxtalOrderId: shippingOrderId },
        })
      : null;

    if (!order && externalId) {
      order = await this.prisma.order.findUnique({
        where: { number: externalId },
      });
    }

    if (!order) {
      this.logger.warn(
        `Webhook Boxtal ignoré : commande introuvable (shippingOrderId=${shippingOrderId}, externalId=${externalId})`,
      );
      return { received: true };
    }

    const docUrl =
      payload?.url ||
      payload?.downloadUrl ||
      payload?.documents?.[0]?.url ||
      null;
    const trackingNumber =
      payload?.trackingNumber ||
      payload?.packageTracking?.[0]?.trackingNumber ||
      null;
    const trackingUrl =
      payload?.trackingUrl ||
      payload?.packageTracking?.[0]?.trackingUrl ||
      null;
    const trackingStatus =
      payload?.status ||
      payload?.trackingStatus ||
      payload?.packageTracking?.[0]?.status ||
      null;

    if (
      eventType.includes('DOCUMENT') ||
      eventType.includes('TRACKING') ||
      docUrl ||
      trackingNumber ||
      trackingStatus
    ) {
      await this.applyBoxtalTrackingState(order.id, {
        labelUrl: docUrl,
        trackingNumber,
        trackingUrl,
        trackingStatus,
      });
    }

    if (this.isConfigured() && order.boxtalOrderId && !docUrl && !trackingNumber) {
      await this.syncOrderFromBoxtal(order.number).catch(() => null);
    }

    return { received: true };
  }
}
