import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { FlaskConical, HeartHandshake, Leaf, Sparkles } from 'lucide-react';
import { apiServerGet } from '@/lib/api-server';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  toAbsoluteUrl,
} from '@/lib/seo';
import type { FeaturedReview, PaginatedResponse, ProductCard, Range } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { HomeHeroCarousel } from '@/components/home/HomeHeroCarousel';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { RangeCard } from '@/components/ui/RangeCard';
import { ProductCarousel } from '@/components/ui/ProductCarousel';
import { StarRating } from '@/components/ui/StarRating';
import { NewsletterBanner } from '@/components/ui/NewsletterBanner';

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} — Soins naturels au karité de Côte d’Ivoire`,
  },
  description: DEFAULT_DESCRIPTION,
  alternates: {
    canonical: toAbsoluteUrl('/'),
  },
  openGraph: {
    title: `${SITE_NAME} — Soins naturels au karité de Côte d’Ivoire`,
    description: DEFAULT_DESCRIPTION,
    url: toAbsoluteUrl('/'),
    siteName: SITE_NAME,
    locale: 'fr_FR',
    type: 'website',
    images: [
      {
        url: toAbsoluteUrl(DEFAULT_OG_IMAGE),
        alt: `${SITE_NAME} — Chantillys de karité de Côte d’Ivoire`,
      },
    ],
  },
};

export default async function HomePage() {
  const [rangesRes, bestSellersRes, featuredReviewsRes] = await Promise.all([
    apiServerGet<Range[]>('/api/ranges?includeProducts=true'),
    apiServerGet<PaginatedResponse<ProductCard>>('/api/products?bestSeller=true&limit=8'),
    apiServerGet<FeaturedReview[]>('/api/reviews/featured'),
  ]);

  const ranges = rangesRes ?? [];
  const bestSellers = bestSellersRes?.items ?? [];
  const featuredReviews = featuredReviewsRes ?? [];

  return (
    <SiteShell>
      {/* Hero Carrousel */}
      <HomeHeroCarousel />

      {/* Nos 3 Gammes de Soins */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <SectionTitle className="mb-8">Nos 3 Gammes de Soins</SectionTitle>
        {ranges.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-3">
            {ranges.map((range) => (
              <RangeCard key={range.slug} range={range} />
            ))}
          </div>
        ) : (
          <p className="text-center text-sm text-brown/70">
            Découvrez bientôt nos trois gammes de soins naturels au karité.
          </p>
        )}
      </section>

      {/* Nos Best-Sellers */}
      {bestSellers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <SectionTitle className="mb-8">Nos Best-Sellers</SectionTitle>
          <ProductCarousel products={bestSellers} />
        </section>
      )}

      {/* L'univers Saniya Beauty — Section éditoriale */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <SectionTitle className="mb-8">L’univers Saniya Beauty</SectionTitle>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              href: '/produit/chantilly-karite-vanille-sugar',
              img: '/images/editorial/vanille-sugar-lifestyle.png',
              alt: 'Chantilly Karité Vanille Sugar appliquée sur la peau',
              kicker: 'Gamme Corps',
              title: 'Textures onctueuses & sensorielles',
            },
            {
              href: '/produit/chantilly-de-cacao',
              img: '/images/editorial/cacao-cheveux-campaign.png',
              alt: 'Soin capillaire Chantilly de Cacao et fèves de cacao',
              kicker: 'Gamme Cheveux',
              title: 'Soins capillaires au ricin & cacao',
            },
            {
              href: '/produit/chantilly-karite-coco-fraise',
              img: '/images/editorial/coco-fraise-pierre.png',
              alt: 'Chantilly Karité Coco Fraise sur pierre naturelle',
              kicker: 'Soin Corporel',
              title: 'Beauté authentique & minimaliste',
            },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="group overflow-hidden rounded-2xl border border-border/80 bg-offwhite shadow-[0_1px_2px_rgba(73,48,36,0.05)] transition hover:shadow-sm"
            >
              <div className="aspect-[3/2] overflow-hidden bg-beige/40">
                <img
                  src={card.img}
                  alt={card.alt}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4 text-center">
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-cocoa">
                  {card.kicker}
                </span>
                <p className="mt-1 font-serif text-lg font-semibold text-brown group-hover:text-green">
                  {card.title}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Le Karité de Côte d'Ivoire + Nos Engagements */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid items-center gap-6 overflow-hidden rounded-2xl border border-sage/50 bg-green-pale p-6 shadow-sm lg:grid-cols-12 lg:p-8">
          <div className="flex flex-col items-center gap-5 sm:flex-row lg:col-span-5 lg:border-r lg:border-sage/50 lg:pr-6">
            <img
              src="/images/karite-bowl-banner.png"
              alt="Le Karité de Côte d'Ivoire"
              className="h-32 w-40 shrink-0 rounded-2xl object-cover shadow-sm"
            />
            <div>
              <h2 className="font-serif text-xl font-semibold leading-snug text-brown sm:text-2xl">
                Le Karité de Côte d’Ivoire
              </h2>
              <p className="mt-2 text-xs font-normal leading-relaxed text-brown/90 sm:text-sm">
                Un ingrédient d’exception, riche et naturel, issu d’un savoir-faire traditionnel.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 lg:pl-2">
            <h3 className="mb-5 text-center font-serif text-xl font-semibold text-brown sm:text-2xl">
              Nos Engagements
            </h3>
            <div className="grid grid-cols-2 gap-4 text-center sm:grid-cols-4">
              <div className="flex flex-col items-center gap-2">
                <Leaf className="h-7 w-7 text-brown/85" strokeWidth={1.5} />
                <span className="text-xs font-medium text-brown">
                  Origine naturelle et responsable
                </span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <HeartHandshake className="h-7 w-7 text-brown/85" strokeWidth={1.5} />
                <span className="text-xs font-medium text-brown">
                  Formules simples et efficaces
                </span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <FlaskConical className="h-7 w-7 text-brown/85" strokeWidth={1.5} />
                <span className="text-xs font-medium text-brown">
                  Sans ingrédients controversés
                </span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <Sparkles className="h-7 w-7 text-brown/85" strokeWidth={1.5} />
                <span className="text-xs font-medium text-brown">
                  Respect de la peau et des cheveux
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ils en parlent mieux que nous */}
      {featuredReviews.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <SectionTitle className="mb-8">Ils en parlent mieux que nous</SectionTitle>
          <div className="grid gap-6 md:grid-cols-3">
            {featuredReviews.slice(0, 3).map((review) => {
              const initials = review.authorName
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              return (
                <div
                  key={review.id}
                  className="flex flex-col justify-between rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm"
                >
                  <div>
                    <StarRating rating={review.rating} size="md" />
                    <p className="mt-3 text-sm font-normal leading-relaxed text-brown/90">
                      « {review.comment} »
                    </p>
                  </div>
                  <div className="mt-5 flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full border border-sage/50 bg-green-pale text-xs font-semibold text-green-dark">
                      {initials}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-brown">{review.authorName}</p>
                      <p className="text-xs text-cocoa">{review.productName}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Bandeau newsletter vert */}
      <NewsletterBanner />
    </SiteShell>
  );
}
