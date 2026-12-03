import React from 'react';
import type { Metadata } from 'next';
import { apiServerGet } from '@/lib/api-server';
import { buildPageMetadata } from '@/lib/seo';
import type { FaqItem } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';
import { ContactClient } from '@/components/contact/ContactClient';

export const metadata: Metadata = buildPageMetadata({
  title: 'Contact — Une question ou un conseil beauté ?',
  description:
    'Contactez l’équipe Saniya Beauty pour toute question sur votre commande, nos chantillys de karité ou nos partenariats.',
  path: '/contact',
});

export default async function ContactPage() {
  const faqs = (await apiServerGet<FaqItem[]>('/api/faq?contact=true')) ?? [];

  return (
    <SiteShell>
      <PageHero
        title="Nous contacter"
        subtitle="Une question, un conseil ou une demande particulière ? Notre équipe est à votre écoute !"
        align="left"
      />
      <ContactClient faqs={faqs} />
      <ReassuranceBar variant={5} />
    </SiteShell>
  );
}
