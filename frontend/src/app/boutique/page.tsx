import React from 'react';
import type { Metadata } from 'next';
import { apiServerGet } from '@/lib/api-server';
import { buildPageMetadata } from '@/lib/seo';
import type { Facets, PaginatedResponse, ProductCard, Range } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';
import { ShopCatalogClient } from '@/components/shop/ShopCatalogClient';

export const metadata: Metadata = buildPageMetadata({
  title: 'Boutique — Chantillys de karité naturelles',
  description:
    'Parcourez toutes nos chantillys de karité pour le corps et les cheveux ainsi que nos beurres bruts de Côte d’Ivoire.',
  path: '/boutique',
  image: '/images/editorial/collection-complete.png',
  imageAlt: 'Boutique Saniya Beauty — Chantillys de karité naturelles',
});

export default async function BoutiquePage() {
  const [facets, ranges, productsRes] = await Promise.all([
    apiServerGet<Facets>('/api/catalog/facets'),
    apiServerGet<Range[]>('/api/ranges'),
    apiServerGet<PaginatedResponse<ProductCard>>('/api/products?limit=50'),
  ]);

  return (
    <SiteShell>
      <PageHero
        title="Notre Boutique"
        subtitle="Découvrez toutes nos chantillys de karité"
        imageSrc="/images/editorial/collection-complete.png"
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Breadcrumb items={[{ label: 'Boutique' }]} />
      </div>
      <ShopCatalogClient
        initialFacets={facets}
        initialRanges={ranges ?? []}
        initialProducts={productsRes?.items ?? []}
      />
      <ReassuranceBar variant={4} />
    </SiteShell>
  );
}
