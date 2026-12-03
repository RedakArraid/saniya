import type { Metadata } from 'next';
import { Cormorant_Garamond, Libre_Baskerville, Manrope } from 'next/font/google';
import './globals.css';
import { getServerPublicSettings } from '@/lib/api-server';
import { AppProviders } from '@/components/providers/AppProviders';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  getSiteUrl,
  SITE_NAME,
  toAbsoluteUrl,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

const libreBaskerville = Libre_Baskerville({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-libre-baskerville',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: `${SITE_NAME} — Soins naturels au karité de Côte d’Ivoire`,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  openGraph: {
    title: `${SITE_NAME} — Soins naturels au karité de Côte d’Ivoire`,
    description: DEFAULT_DESCRIPTION,
    siteName: SITE_NAME,
    locale: 'fr_FR',
    type: 'website',
    images: [
      {
        url: toAbsoluteUrl(DEFAULT_OG_IMAGE),
        alt: `${SITE_NAME} — Soins naturels au karité de Côte d’Ivoire`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} — Soins naturels au karité de Côte d’Ivoire`,
    description: DEFAULT_DESCRIPTION,
    images: [toAbsoluteUrl(DEFAULT_OG_IMAGE)],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialSettings = await getServerPublicSettings();

  return (
    <html
      lang="fr"
      className={`${libreBaskerville.variable} ${cormorant.variable} ${manrope.variable}`}
    >
      <body className="font-sans antialiased bg-cream text-brown min-h-screen flex flex-col">
        <AppProviders initialSettings={initialSettings}>{children}</AppProviders>
      </body>
    </html>
  );
}
