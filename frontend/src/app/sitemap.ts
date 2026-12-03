import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';
import type { ArticleCategory, ArticleSummary, PaginatedResponse, ProductCard, Range } from '@/lib/types';

export const dynamic = 'force-dynamic';

const INTERNAL_API_URL = (process.env.INTERNAL_API_URL || 'http://backend:4000').replace(/\/$/, '');

async function fetchJsonSafe<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${INTERNAL_API_URL}${path}`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${baseUrl}/boutique`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/boutique/corps`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/boutique/cheveux`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/boutique/pure`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/conseils`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/a-propos`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/faq`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/livraison-retours`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${baseUrl}/cgv`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/mentions-legales`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/confidentialite`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const [ranges, productsRes, categories, articlesRes] = await Promise.all([
    fetchJsonSafe<Range[]>('/api/ranges'),
    fetchJsonSafe<PaginatedResponse<ProductCard>>('/api/products?limit=50'),
    fetchJsonSafe<ArticleCategory[]>('/api/article-categories'),
    fetchJsonSafe<PaginatedResponse<ArticleSummary>>('/api/articles?limit=50'),
  ]);

  const seen = new Set(staticEntries.map((e) => e.url));
  const dynamicEntries: MetadataRoute.Sitemap = [];

  for (const r of ranges ?? []) {
    const url = `${baseUrl}/boutique/${encodeURIComponent(r.slug)}`;
    if (!seen.has(url)) {
      seen.add(url);
      dynamicEntries.push({
        url,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.85,
      });
    }
  }

  for (const p of productsRes?.items ?? []) {
    const url = `${baseUrl}/produit/${encodeURIComponent(p.slug)}`;
    if (!seen.has(url)) {
      seen.add(url);
      dynamicEntries.push({
        url,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  }

  for (const c of categories ?? []) {
    const url = `${baseUrl}/conseils/${encodeURIComponent(c.slug)}`;
    if (!seen.has(url)) {
      seen.add(url);
      dynamicEntries.push({
        url,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.75,
      });
    }
  }

  for (const a of articlesRes?.items ?? []) {
    const url = `${baseUrl}/conseils/${encodeURIComponent(a.category.slug)}/${encodeURIComponent(a.slug)}`;
    if (!seen.has(url)) {
      seen.add(url);
      dynamicEntries.push({
        url,
        lastModified: a.publishedAt ? new Date(a.publishedAt) : now,
        changeFrequency: 'monthly',
        priority: 0.75,
      });
    }
  }

  return [...staticEntries, ...dynamicEntries];
}
