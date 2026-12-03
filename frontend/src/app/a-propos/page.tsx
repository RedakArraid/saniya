import React from 'react';
import type { Metadata } from 'next';
import { Leaf, ShieldCheck, Sprout } from 'lucide-react';
import { buildPageMetadata } from '@/lib/seo';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { AfricaIcon } from '@/components/ui/AfricaIcon';

export const metadata: Metadata = buildPageMetadata({
  title: 'À propos — Notre histoire & nos engagements',
  description:
    'Découvrez l’histoire de Saniya Beauty, notre karité de Côte d’Ivoire issu de coopératives locales de femmes et nos valeurs éthiques.',
  path: '/a-propos',
  image: '/images/shea-tree.png',
  imageAlt: 'Arbre de karité en Côte d’Ivoire — Saniya Beauty',
});

export default function AProposPage() {
  return (
    <SiteShell>
      <PageHero
        title="À propos de Saniya Beauty"
        subtitle="Des soins naturels au karité de Côte d’Ivoire, pour révéler la beauté de votre peau et de vos cheveux."
        align="left"
      />

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6">
        {/* Notre histoire */}
        <section className="grid items-center gap-8 md:grid-cols-12">
          <div className="md:col-span-6">
            <img
              src="/images/shea-tree.png"
              alt="Arbre de karité en Côte d'Ivoire"
              className="aspect-[16/10] w-full rounded-2xl object-cover shadow-sm"
            />
          </div>
          <div className="md:col-span-6">
            <h2 className="font-serif text-2xl font-semibold text-brown sm:text-3xl">
              Notre histoire
            </h2>
            <div className="my-3 h-0.5 w-14 rounded-full bg-green" />
            <p className="text-sm font-normal leading-relaxed text-brown/90 sm:text-base">
              Saniya Beauty est née d’une passion : valoriser les richesses naturelles de la Côte
              d’Ivoire, en particulier le karité, et les mettre au service de votre bien-être.
            </p>
            <p className="mt-4 text-sm font-normal leading-relaxed text-brown/90 sm:text-base">
              Nous proposons des soins simples, efficaces et naturels, formulés avec des ingrédients
              de qualité, pour une beauté authentique et respectueuse de la peau et des cheveux.
            </p>
          </div>
        </section>

        {/* Nos valeurs */}
        <section className="rounded-2xl border border-sage/50 bg-green-pale px-6 py-8 shadow-sm sm:px-8">
          <SectionTitle className="mb-8">Nos valeurs</SectionTitle>
          <div className="grid grid-cols-2 gap-6 text-center md:grid-cols-4 md:divide-x md:divide-sage/50">
            <div className="flex flex-col items-center px-3">
              <Leaf className="h-8 w-8 text-green-dark" strokeWidth={1.5} />
              <h3 className="mt-3 font-serif text-lg font-semibold text-brown">Naturel</h3>
              <p className="mt-1 text-xs font-normal text-cocoa sm:text-sm">
                Des formules saines et douces
              </p>
            </div>
            <div className="flex flex-col items-center px-3">
              <AfricaIcon className="h-8 w-8 text-green-dark" />
              <h3 className="mt-3 font-serif text-lg font-semibold text-brown">Local</h3>
              <p className="mt-1 text-xs font-normal text-cocoa sm:text-sm">
                Un karité de Côte d’Ivoire
              </p>
            </div>
            <div className="flex flex-col items-center px-3">
              <Sprout className="h-8 w-8 text-green-dark" strokeWidth={1.5} />
              <h3 className="mt-3 font-serif text-lg font-semibold text-brown">Éthique</h3>
              <p className="mt-1 text-xs font-normal text-cocoa sm:text-sm">
                Un commerce équitable et responsable
              </p>
            </div>
            <div className="flex flex-col items-center px-3">
              <ShieldCheck className="h-8 w-8 text-green-dark" strokeWidth={1.5} />
              <h3 className="mt-3 font-serif text-lg font-semibold text-brown">Qualité</h3>
              <p className="mt-1 text-xs font-normal text-cocoa sm:text-sm">
                Des soins efficaces et sécurisés
              </p>
            </div>
          </div>
        </section>

        {/* Notre engagement */}
        <section className="grid items-center gap-8 md:grid-cols-12">
          <div className="md:col-span-6">
            <h2 className="font-serif text-2xl font-semibold text-brown sm:text-3xl">
              Notre engagement
            </h2>
            <div className="my-3 h-0.5 w-14 rounded-full bg-green" />
            <p className="text-sm font-normal leading-relaxed text-brown/90 sm:text-base">
              Soutenir les coopératives locales de femmes, contribuer à l’autonomie économique et
              promouvoir une beauté plus naturelle, durable et solidaire.
            </p>
          </div>
          <div className="md:col-span-6">
            <img
              src="/images/shea-hands.png"
              alt="Mains tenant des noix de karité en Côte d'Ivoire"
              className="aspect-[16/10] w-full rounded-2xl object-cover shadow-sm"
            />
          </div>
        </section>

        {/* Green Banner */}
        <div className="flex items-center justify-center gap-3 rounded-2xl bg-green px-6 py-4 text-center text-white shadow-sm">
          <Sprout className="h-6 w-6 shrink-0" strokeWidth={1.5} />
          <p className="font-serif text-lg font-semibold sm:text-xl">
            Une beauté naturelle, responsable et engagée.
          </p>
        </div>
      </div>
    </SiteShell>
  );
}
