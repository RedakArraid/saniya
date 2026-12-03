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
      'Des chantillys de karité onctueuses pour nourrir, hydrater et sublimer votre peau et vos cheveux.',
    ctaLabel: 'Découvrir la collection',
    ctaHref: '/boutique',
    image: '/images/hero-vanille.png',
    imageAlt: 'Chantilly Karité Vanille Sugar Saniya Beauty',
  },
  {
    id: 'corps',
    titlePrefix: 'Une peau douce et ',
    titleEmphasis: 'veloutée.',
    subtitle:
      'Nos soins corporels fouettés fondent instantanément pour hydrater et parfumer délicatement votre peau.',
    ctaLabel: 'Découvrir la Gamme Corps',
    ctaHref: '/boutique/corps',
    image: '/images/whipped-cream-texture.png',
    imageAlt: 'Texture chantilly fouettée Saniya Beauty',
  },
  {
    id: 'cheveux',
    titlePrefix: 'Des cheveux forts et ',
    titleEmphasis: 'nourris.',
    subtitle:
      'Enrichis à l’huile de ricin et aux beurres végétaux pour fortifier les longueurs et limiter la casse.',
    ctaLabel: 'Découvrir la Gamme Cheveux',
    ctaHref: '/boutique/cheveux',
    image: '/images/karite-bowl-banner.png',
    imageAlt: 'Beurre de karité et soins capillaires Saniya Beauty',
  },
  {
    id: 'pure',
    titlePrefix: 'L’authenticité du karité ',
    titleEmphasis: 'de Côte d’Ivoire.',
    subtitle:
      'Des beurres bruts 100 % naturels issus de coopératives locales, sans parfum ajouté, pour toute la famille.',
    ctaLabel: 'Découvrir la Gamme Pure',
    ctaHref: '/boutique/pure',
    image: '/images/shea-hands.png',
    imageAlt: 'Noix de karité de Côte d’Ivoire',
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
      className="relative overflow-hidden border-b border-border/60 bg-gradient-to-br from-[#F9EFE3] via-[#FBF6F0] to-[#EFE2D0]"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-12">
        {/* Left copy */}
        <div className="lg:col-span-6">
          <h1 className="font-serif text-3xl font-semibold leading-[1.12] text-brown sm:text-5xl">
            {slide.titlePrefix}
            <span className="italic text-green">{slide.titleEmphasis}</span>
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#3B2314]/90 sm:text-base">
            {slide.subtitle}
          </p>

          <div className="mt-6">
            <Link
              href={slide.ctaHref}
              className="inline-flex items-center gap-2 rounded-full bg-green px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-green-dark"
            >
              <span>{slide.ctaLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* 4 Pictos */}
          <div className="mt-8 grid grid-cols-4 gap-3 border-t border-border/60 pt-5 text-center sm:max-w-lg">
            <div className="flex flex-col items-center gap-1.5">
              <Leaf className="h-6 w-6 text-brown/85" strokeWidth={1.5} />
              <span className="text-[11px] font-medium leading-tight text-brown sm:text-xs">
                Ingrédients naturels
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <AfricaIcon className="h-6 w-6 text-brown/85" />
              <span className="text-[11px] font-medium leading-tight text-brown sm:text-xs">
                Karité de Côte d’Ivoire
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
          <div className="relative mx-auto aspect-[16/10] max-w-xl overflow-hidden rounded-3xl border border-white/70 bg-white/40 shadow-md">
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
              idx === active ? 'w-6 bg-green' : 'w-2.5 bg-[#D4C2AE] hover:bg-brown/50'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
