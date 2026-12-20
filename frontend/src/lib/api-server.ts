import { cookies } from 'next/headers';
import type { PublicSettings } from './types';

const INTERNAL_API_URL = process.env.INTERNAL_API_URL || 'http://backend:4000';

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  paymentMode: 'mock',
  stripePublishableKey: null,
  paypalEnabled: false,
  googleEnabled: false,
  facebookEnabled: false,
  freeShippingThresholdCents: 5900,
  codFeeCents: 190,
  lowStockThreshold: 5,
  contactEmail: 'contact@saniyabeauty.com',
  contactPhone: '+33 7 82 46 02 61',
  contactHours: 'Du lundi au vendredi, de 9h à 18h',
  contactAddress: 'Saniya Beauty\nFrance',
  bannerLeftText: "Livraison offerte dès 59 € d'achat en France",
  bannerRightText: 'Soins naturels | Beurres végétaux purs',
  socialLinks: {
    instagram: 'https://instagram.com/saniyabeauty',
    tiktok: 'https://tiktok.com/@saniyabeauty',
    facebook: 'https://facebook.com/saniyabeauty',
    youtube: 'https://youtube.com/@saniyabeauty',
  },
  activeOffers: [],
};

export async function apiServerGet<T>(path: string): Promise<T | null> {
  const normalizedPath = path.startsWith('/api') ? path : `/api${path.startsWith('/') ? path : `/${path}`}`;
  try {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore
      .getAll()
      .map((c) => `${c.name}=${c.value}`)
      .join('; ');

    const res = await fetch(`${INTERNAL_API_URL}${normalizedPath}`, {
      method: 'GET',
      headers: cookieHeader ? { Cookie: cookieHeader } : undefined,
      cache: 'no-store',
    });

    if (!res.ok) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getServerPublicSettings(): Promise<PublicSettings> {
  const settings = await apiServerGet<PublicSettings>('/api/settings/public');
  return settings ? { ...DEFAULT_PUBLIC_SETTINGS, ...settings } : DEFAULT_PUBLIC_SETTINGS;
}
