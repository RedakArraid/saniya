import React, { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { apiServerGet } from '@/lib/api-server';
import { buildPageMetadata, toAbsoluteUrl } from '@/lib/seo';
import type { PaginatedResponse, ProductCard, ProductDetail, Review } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { ProductDetailClient } from '@/components/product/ProductDetailClient';

const getProduct = cache(async (slug: string) => {
  return apiServerGet<ProductDetail>(`/api/products/${encodeURIComponent(slug)}`);
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) {
    return buildPageMetadata({
      title: 'Produit introuvable',
      path: `/produit/${slug}`,
    });
  }

  return buildPageMetadata({
    title: `${product.name} — ${product.range.name}`,
    description: product.shortDescription || product.subtitle || product.description,
    path: `/produit/${product.slug}`,
    image: product.imageUrl,
    imageAlt: `${product.name} — ${product.range.name} (${product.volumeMl} ml)`,
  });
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [product, related, reviews] = await Promise.all([
    getProduct(slug),
    apiServerGet<ProductCard[]>(`/api/products/${encodeURIComponent(slug)}/related`),
    apiServerGet<PaginatedResponse<Review>>(
      `/api/products/${encodeURIComponent(slug)}/reviews?page=1&limit=5`,
    ),
  ]);

  if (!product) {
    notFound();
  }

  const productImages = (
    product.images?.length ? product.images.map((img) => img.url) : [product.imageUrl]
  ).map((url) => toAbsoluteUrl(url));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.shortDescription || product.description || product.subtitle,
    image: productImages,
    sku: product.slug,
    brand: {
      '@type': 'Brand',
      name: 'Saniya Beauty',
    },
    offers: {
      '@type': 'Offer',
      url: toAbsoluteUrl(`/produit/${product.slug}`),
      priceCurrency: 'EUR',
      price: (product.priceCents / 100).toFixed(2),
      availability:
        product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
    ...(product.ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(product.ratingAvg.toFixed(1)),
            reviewCount: product.ratingCount,
          },
        }
      : {}),
  };

  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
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
