'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FlaskConical, Heart, Leaf } from 'lucide-react';
import { AfricaIcon } from '@/components/ui/AfricaIcon';

interface HeroSlide {
  id: string;
  titlePrefix: string;
  titleEmphasis: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  image: string;
  imageAlt: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'vanille',
    titlePrefix: 'La nature au cœur de ',
    titleEmphasis: 'votre beauté.',
    subtitle:
      'Des soins onctueux pour prendre soin de votre peau et de vos cheveux, naturellement.',
    ctaLabel: 'Découvrir la collection',
    ctaHref: '/boutique',
    image: '/images/editorial/collection-complete.png',
    imageAlt: 'Collection Saniya Beauty — Soins naturels au karité',
  },
  {
    id: 'corps',
    titlePrefix: 'Une peau douce et ',
    titleEmphasis: 'veloutée.',
    subtitle:
      'Nos soins corporels fouettés fondent instantanément pour hydrater et parfumer délicatement votre peau.',
    ctaLabel: 'Découvrir la Gamme Corps',
    ctaHref: '/boutique/corps',
    image: '/images/editorial/vanille-sugar-lifestyle.png',
    imageAlt: 'Chantilly Karité Vanille Sugar Saniya Beauty sur peau satinée',
  },
  {
    id: 'cheveux',
    titlePrefix: 'Des cheveux forts et ',
    titleEmphasis: 'nourris.',
    subtitle:
      'Enrichis à l’huile de ricin et aux beurres végétaux pour fortifier les longueurs et limiter la casse.',
    ctaLabel: 'Découvrir la Gamme Cheveux',
    ctaHref: '/boutique/cheveux',
    image: '/images/editorial/cacao-cheveux-campaign.png',
    imageAlt: 'Chantilly de Cacao et soins capillaires Saniya Beauty',
  },
  {
    id: 'pure',
    titlePrefix: 'L’authenticité du karité ',
    titleEmphasis: '100 % pur.',
    subtitle:
      'Des beurres bruts 100 % naturels issus de coopératives locales, sans parfum ajouté, pour toute la famille.',
    ctaLabel: 'Découvrir la Gamme Pure',
    ctaHref: '/boutique/pure',
    image: '/images/editorial/coco-fraise-campaign.png',
    imageAlt: 'Soin corporel Chantilly Karité Coco Fraise Saniya Beauty',
  },
];

export function HomeHeroCarousel() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  const slide = HERO_SLIDES[active];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Présentation Saniya Beauty"
      className="relative overflow-hidden border-b border-border bg-beige/55"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-12">
        {/* Left copy */}
        <div className="min-w-0 lg:col-span-6">
          <h1 className="font-serif text-2xl font-semibold leading-[1.14] text-brown sm:text-4xl lg:text-5xl">
            {slide.titlePrefix}
            <span className="italic text-green">{slide.titleEmphasis}</span>
          </h1>

          <p className="mt-4 max-w-xl text-sm font-normal leading-relaxed text-brown/90 sm:text-base">
            {slide.subtitle}
          </p>

          <div className="mt-6">
            <Link
              href={slide.ctaHref}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green px-7 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark sm:w-auto"
            >
              <span>{slide.ctaLabel}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>

          {/* 4 Pictos */}
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border/60 pt-5 text-center sm:max-w-lg sm:grid-cols-4 sm:gap-3">
            <div className="flex flex-col items-center gap-1.5">
              <Leaf className="h-6 w-6 text-brown/85" strokeWidth={1.5} />
              <span className="text-[11px] font-medium leading-tight text-brown sm:text-xs">
                Ingrédients naturels
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <AfricaIcon className="h-6 w-6 text-brown/85" />
              <span className="text-[11px] font-medium leading-tight text-brown sm:text-xs">
                Karité pur &amp; naturel
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <FlaskConical className="h-6 w-6 text-brown/85" strokeWidth={1.5} />
              <span className="text-[11px] font-medium leading-tight text-brown sm:text-xs">
                Sans paraben
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Heart className="h-6 w-6 text-brown/85" strokeWidth={1.5} />
              <span className="text-[11px] font-medium leading-tight text-brown sm:text-xs">
                Formules douces
              </span>
            </div>
          </div>
        </div>

        {/* Right visual */}
        <div className="lg:col-span-6">
          <div className="relative mx-auto aspect-[16/10] max-w-xl overflow-hidden rounded-3xl border border-border/80 bg-offwhite/60 shadow-sm">
            <img
              src={slide.image}
              alt={slide.imageAlt}
              className="h-full w-full object-cover transition-opacity duration-500"
            />
          </div>
        </div>
      </div>

      {/* Dots */}
      <div className="flex items-center justify-center gap-2 pb-4">
        {HERO_SLIDES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            aria-label={`Diapositive ${idx + 1}`}
            aria-current={idx === active ? 'true' : undefined}
            onClick={() => setActive(idx)}
            className={`h-2.5 rounded-full transition-all ${
              idx === active ? 'w-6 bg-green' : 'w-2.5 bg-border hover:bg-brown/50'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
