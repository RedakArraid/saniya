import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Range } from '@/lib/types';

export function RangeCard({ range }: { range: Range }) {
  const bgMap: Record<string, string> = {
    corps: 'bg-pink-range',
    cheveux: 'bg-yellow-range',
    pure: 'bg-green-range',
  };
  const bgClass = bgMap[range.slug] || 'bg-beige';
  const products = (range.products ?? []).slice(0, 3);

  return (
    <div
      className={`flex flex-col items-center justify-between rounded-2xl ${bgClass} p-6 text-center shadow-sm transition hover:shadow-md`}
    >
      <div>
        <h3 className="font-serif text-xl font-semibold text-brown sm:text-2xl">
          {range.name}
        </h3>
        <p className="mt-1 text-xs font-medium text-brown/85 sm:text-sm">
          {range.tagline || range.subtitle}
        </p>
      </div>

      <div className="my-5 grid grid-cols-3 items-end gap-2">
        {products.map((p) => (
          <Link
            key={p.id}
            href={`/produit/${p.slug}`}
            className="group block overflow-hidden rounded-xl"
          >
            <img
              src={p.imageUrl}
              alt={`${p.name} — ${range.name}`}
              className="mx-auto h-24 w-full object-contain transition duration-300 group-hover:scale-105 sm:h-28"
            />
          </Link>
        ))}
      </div>

      <Link
        href={`/boutique/${range.slug}`}
        className="inline-flex items-center gap-2 rounded-full bg-brown px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-brown-dark sm:text-sm"
      >
        <span>Voir la gamme</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
