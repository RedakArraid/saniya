import React from 'react';
import { apiServerGet } from '@/lib/api-server';
import type { Facets, PaginatedResponse, ProductCard, Range } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';
import { ShopCatalogClient } from '@/components/shop/ShopCatalogClient';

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
