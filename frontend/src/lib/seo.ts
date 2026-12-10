import type { Metadata } from 'next';

export const SITE_NAME = 'Saniya Beauty';
export const DEFAULT_DESCRIPTION =
  'Chantillys de karité onctueuses et soins naturels de Côte d’Ivoire pour nourrir, hydrater et sublimer votre peau et vos cheveux.';
export const DEFAULT_OG_IMAGE = '/images/editorial/collection-complete.png';

export function getSiteUrl(): string {
  const raw = process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:8088';
  return raw.replace(/\/$/, '');
}

export function toAbsoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${getSiteUrl()}${normalizedPath}`;
}

export function buildPageMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  image = DEFAULT_OG_IMAGE,
  imageAlt = `${SITE_NAME} — Soins naturels au karité de Côte d’Ivoire`,
  type = 'website',
}: {
  title: string;
  description?: string;
  path?: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article';
}): Metadata {
  const url = toAbsoluteUrl(path);
  const imageUrl = toAbsoluteUrl(image);

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url,
      siteName: SITE_NAME,
      locale: 'fr_FR',
      type,
      images: [
        {
          url: imageUrl,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [imageUrl],
    },
  };
}
