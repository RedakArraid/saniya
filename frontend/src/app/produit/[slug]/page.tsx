import React from 'react';
import { notFound } from 'next/navigation';
import { apiServerGet } from '@/lib/api-server';
import type { PaginatedResponse, ProductCard, ProductDetail, Review } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { ProductDetailClient } from '@/components/product/ProductDetailClient';

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [product, related, reviews] = await Promise.all([
    apiServerGet<ProductDetail>(`/api/products/${encodeURIComponent(slug)}`),
    apiServerGet<ProductCard[]>(`/api/products/${encodeURIComponent(slug)}/related`),
    apiServerGet<PaginatedResponse<Review>>(
      `/api/products/${encodeURIComponent(slug)}/reviews?page=1&limit=5`,
    ),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <SiteShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Breadcrumb
          items={[
            {
              label: product.range.name.replace(/^Gamme\s+/i, ''),
              href: `/boutique/${product.range.slug}`,
            },
            { label: product.name },
          ]}
        />
      </div>
      <ProductDetailClient
        product={product}
        relatedProducts={related ?? []}
        initialReviews={reviews}
      />
    </SiteShell>
  );
}
