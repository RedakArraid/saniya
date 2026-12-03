'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useStore } from '@/components/providers/StoreContext';
import type { PaginatedResponse, ProductCard as ProductCardType } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { ProductCard } from '@/components/ui/ProductCard';

export default function FavorisGuestPage() {
  const { user, favoriteIds, favorites } = useStore();

  const allProductsQuery = useQuery({
    queryKey: ['all-products-for-favorites'],
    queryFn: () => apiClient.get<PaginatedResponse<ProductCardType>>('/api/products?limit=100'),
    enabled: !user && favoriteIds.length > 0,
  });

  const displayedProducts = useMemo(() => {
    if (user) return favorites;
    const all = allProductsQuery.data?.items ?? [];
    return all.filter((p) => favoriteIds.includes(p.id));
  }, [user, favorites, allProductsQuery.data, favoriteIds]);

  return (
    <SiteShell>
      <PageHero
        title="Mes Favoris"
        subtitle="Retrouvez les soins Saniya Beauty que vous avez sélectionnés."
      />
      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <Breadcrumb items={[{ label: 'Mes Favoris' }]} />

        {!user && favoriteIds.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sage/50 bg-green-pale px-5 py-3.5 text-sm text-green-dark">
            <span>
              Connectez-vous pour enregistrer définitivement vos favoris sur votre compte.
            </span>
            <Link
              href="/compte/connexion?next=/compte/favoris"
              className="rounded-lg bg-green px-4 py-1.5 text-xs font-medium text-white hover:bg-green-dark"
            >
              Me connecter
            </Link>
          </div>
        )}

        {displayedProducts.length === 0 ? (
          <div className="my-8 rounded-2xl border border-border/80 bg-offwhite p-10 text-center">
            <Heart className="mx-auto h-10 w-10 text-cocoa/50" strokeWidth={1.5} />
            <h2 className="mt-3 font-serif text-xl font-semibold text-brown">
              Votre liste de favoris est vide
            </h2>
            <p className="mt-1.5 text-sm text-cocoa">
              Cliquez sur le cœur d’un produit pour le retrouver facilement ici.
            </p>
            <Link
              href="/boutique"
              className="mt-5 inline-flex rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
            >
              Découvrir la boutique
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
            {displayedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </SiteShell>
  );
}
