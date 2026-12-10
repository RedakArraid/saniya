import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getProductAccent } from '@/lib/product-colors';
import type { Range } from '@/lib/types';

export function RangeCard({ range }: { range: Range }) {
  const bgMap: Record<string, string> = {
    corps: 'bg-beige/75 border border-border/80',
    cheveux: 'bg-offwhite border border-border',
    pure: 'bg-green-pale border border-sage/50',
  };
  const cardSurfaceClass = bgMap[range.slug] || 'bg-beige/60 border border-border/80';
  const products = (range.products ?? []).slice(0, 3);

  return (
    <div
      className={`flex flex-col items-center justify-between rounded-2xl ${cardSurfaceClass} p-6 text-center shadow-[0_1px_2px_rgba(73,48,36,0.05)] transition hover:shadow-sm`}
    >
      <div>
        <h3 className="font-serif text-xl font-semibold text-brown sm:text-2xl">
          {range.name}
        </h3>
        <p className="mt-1 text-xs font-normal text-cocoa sm:text-sm">
          {range.tagline || range.subtitle}
        </p>
      </div>

      <div className="my-5 grid grid-cols-3 items-end gap-2">
        {products.map((p) => (
          <Link
            key={p.id}
            href={`/produit/${p.slug}`}
            className="group flex flex-col items-center overflow-hidden rounded-xl"
          >
            <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-border/50 bg-[#FBEBEC] p-1.5 sm:h-28">
              <img
                src={p.imageUrl}
                alt={`${p.name} — ${range.name}`}
                className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
              />
            </div>
            <span
              aria-hidden="true"
              className="mt-1.5 h-2.5 w-2.5 rounded-full border border-brown/15"
              style={{ backgroundColor: getProductAccent(p.slug, range.slug) }}
            />
          </Link>
        ))}
      </div>

      <Link
        href={`/boutique/${range.slug}`}
        className="inline-flex items-center gap-2 rounded-lg bg-brown px-6 py-2.5 text-xs font-medium text-white transition hover:bg-brown-dark sm:text-sm"
      >
        <span>Voir la gamme</span>
        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
      </Link>
    </div>
  );
}
