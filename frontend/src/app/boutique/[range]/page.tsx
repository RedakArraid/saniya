import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { apiServerGet } from '@/lib/api-server';
import { buildPageMetadata } from '@/lib/seo';
import type { Facets, PaginatedResponse, ProductCard, Range } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';
import { ShopCatalogClient } from '@/components/shop/ShopCatalogClient';

const VALID_RANGES: Record<string, { title: string; subtitle: string; heroImage: string }> = {
  corps: {
    title: 'Gamme Corps',
    subtitle: 'Des soins corporels fouettés au karité pour nourrir et satiner votre peau.',
    heroImage: '/images/editorial/vanille-sugar-lifestyle.png',
  },
  cheveux: {
    title: 'Gamme Cheveux',
    subtitle: 'Des chantillys capillaires enrichies à l’huile de ricin pour fortifier et hydrater.',
    heroImage: '/images/editorial/cacao-cheveux-campaign.png',
  },
  pure: {
    title: 'Gamme Pure',
    subtitle: 'Des beurres bruts 100 % naturels pour la peau et les cheveux, sans parfum ajouté.',
    heroImage: '/images/editorial/collection-complete.png',
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ range: string }>;
}): Promise<Metadata> {
  const { range } = await params;
  const meta = VALID_RANGES[range];
  if (!meta) {
    return buildPageMetadata({
      title: 'Gamme introuvable',
      path: `/boutique/${range}`,
    });
  }
  const ranges = await apiServerGet<Range[]>('/api/ranges');
  const currentRange = (ranges ?? []).find((r) => r.slug === range);

  return buildPageMetadata({
    title: currentRange?.name || meta.title,
    description: currentRange?.subtitle || meta.subtitle,
    path: `/boutique/${range}`,
    image: meta.heroImage,
    imageAlt: currentRange?.name || meta.title,
  });
}

export default async function RangeBoutiquePage({
  params,
}: {
  params: Promise<{ range: string }>;
}) {
  const { range } = await params;
  const meta = VALID_RANGES[range];
  if (!meta) {
    notFound();
  }

  const [facets, ranges, productsRes] = await Promise.all([
    apiServerGet<Facets>('/api/catalog/facets'),
    apiServerGet<Range[]>('/api/ranges'),
    apiServerGet<PaginatedResponse<ProductCard>>(
      `/api/products?range=${encodeURIComponent(range)}&limit=50`,
    ),
  ]);

  const currentRange = (ranges ?? []).find((r) => r.slug === range);

  return (
    <SiteShell>
      <PageHero
        title={currentRange?.name || meta.title}
        subtitle={currentRange?.subtitle || meta.subtitle}
        imageSrc={meta.heroImage}
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Breadcrumb
          items={[
            { label: 'Boutique', href: '/boutique' },
            { label: currentRange?.name || meta.title },
          ]}
        />
      </div>
      <ShopCatalogClient
        fixedRangeSlug={range}
        initialFacets={facets}
        initialRanges={ranges ?? []}
        initialProducts={productsRes?.items ?? []}
      />
      <ReassuranceBar variant={4} />
    </SiteShell>
  );
}
