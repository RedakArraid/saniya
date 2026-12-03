import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { apiServerGet } from '@/lib/api-server';
import { buildPageMetadata } from '@/lib/seo';
import type { FaqItem } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Accordion } from '@/components/ui/Accordion';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';

export const metadata: Metadata = buildPageMetadata({
  title: 'Foire aux questions (FAQ)',
  description:
    'Retrouvez toutes les réponses sur nos chantillys de karité naturelles, la livraison, les retours et le suivi de vos commandes.',
  path: '/faq',
});

export default async function FaqPage() {
  const faqs = (await apiServerGet<FaqItem[]>('/api/faq')) ?? [];

  const grouped = faqs.reduce<Record<string, FaqItem[]>>((acc, item) => {
    const key = item.category || 'Général';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <SiteShell>
      <PageHero
        title="Foire aux questions"
        subtitle="Toutes les réponses sur nos soins naturels, la livraison et vos commandes."
      />
      <div className="mx-auto max-w-4xl px-4 pb-10 sm:px-6">
        <Breadcrumb items={[{ label: 'FAQ' }]} />

        {faqs.length === 0 ? (
          <div className="my-6 rounded-2xl border border-border/80 bg-offwhite p-8 text-center">
            <p className="text-sm text-cocoa">Aucune question disponible pour le moment.</p>
          </div>
        ) : (
          <div className="mt-4 space-y-8">
            {Object.entries(grouped).map(([category, items]) => (
              <section key={category}>
                <h2 className="mb-3 font-serif text-xl font-semibold text-brown sm:text-2xl">
                  {category}
                </h2>
                <Accordion items={items} />
              </section>
            ))}
          </div>
        )}

        <div className="mt-10 rounded-2xl border border-sage/50 bg-green-pale p-6 text-center">
          <p className="font-serif text-lg font-semibold text-brown">
            Vous n’avez pas trouvé votre réponse ?
          </p>
          <p className="mt-1 text-sm text-cocoa">
            Notre équipe vous répond avec plaisir du lundi au vendredi.
          </p>
          <Link
            href="/contact"
            className="mt-4 inline-flex rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            Nous contacter
          </Link>
        </div>
      </div>
      <ReassuranceBar variant={5} />
    </SiteShell>
  );
}
