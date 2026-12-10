'use client';

import React, { useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ProductCard as ProductCardType } from '@/lib/types';
import { ProductCard } from './ProductCard';

export function ProductCarousel({ products }: { products: ProductCardType[] }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    slidesToScroll: 1,
    loop: products.length > 4,
  });

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  if (!products.length) return null;

  return (
    <div className="relative">
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="-ml-4 flex">
          {products.map((product) => (
            <div
              key={product.id}
              className="min-w-0 flex-[0_0_78%] pl-4 sm:flex-[0_0_46%] md:flex-[0_0_33.333%] lg:flex-[0_0_25%]"
            >
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>

      {products.length > 4 && (
        <>
          <button
            type="button"
            aria-label="Produits précédents"
            onClick={scrollPrev}
            className="absolute -left-2 top-1/3 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-offwhite text-brown shadow-sm transition hover:bg-beige md:flex lg:-left-4"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            aria-label="Produits suivants"
            onClick={scrollNext}
            className="absolute -right-2 top-1/3 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-offwhite text-brown shadow-sm transition hover:bg-beige md:flex lg:-right-4"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </>
      )}
    </div>
  );
}
