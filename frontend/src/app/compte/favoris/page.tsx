'use client';

import React from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';
import { AccountShell } from '@/components/account/AccountShell';
import { ProductCard } from '@/components/ui/ProductCard';

export default function MesFavorisClientPage() {
  const { favorites } = useStore();

  return (
    <AccountShell>
      <div className="rounded-2xl border border-border/70 bg-white p-6 shadow-sm">
        <h2 className="font-serif text-2xl font-semibold text-brown">
          Mes favoris ({favorites.length})
        </h2>

        {favorites.length === 0 ? (
          <div className="mt-6 rounded-xl bg-cream/60 p-8 text-center">
            <Heart className="mx-auto h-10 w-10 text-brown/40" />
            <p className="mt-3 text-sm text-brown/80">
              Vous n’avez aucun produit dans vos favoris pour le moment.
            </p>
            <Link
              href="/boutique"
              className="mt-4 inline-flex rounded-full bg-green px-6 py-2 text-xs font-semibold text-white"
            >
              Parcourir la boutique
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3">
            {favorites.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </AccountShell>
  );
}
