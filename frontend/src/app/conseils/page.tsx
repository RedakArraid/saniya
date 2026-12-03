import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { apiServerGet } from '@/lib/api-server';
import { formatDate } from '@/lib/format';
import { buildPageMetadata } from '@/lib/seo';
import type { ArticleCategory, ArticleSummary, PaginatedResponse } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { NewsletterBanner } from '@/components/ui/NewsletterBanner';

export const metadata: Metadata = buildPageMetadata({
  title: 'Le Journal Beauté — Conseils & rituels au karité',
  description:
    'Rituels naturels, conseils d’application et vertus du beurre de karité de Côte d’Ivoire pour la peau et les cheveux.',
  path: '/conseils',
  image: '/images/shea-tree.png',
  imageAlt: 'Le Journal Beauté Saniya Beauty',
});

export default async function ConseilsPage() {
  const [categoriesRes, articlesRes] = await Promise.all([
    apiServerGet<ArticleCategory[]>('/api/article-categories'),
    apiServerGet<PaginatedResponse<ArticleSummary>>('/api/articles?limit=20'),
  ]);

  const categories = categoriesRes ?? [];
  const articles = articlesRes?.items ?? [];

  return (
    <SiteShell>
      <PageHero
        title="Le Journal Beauté"
        subtitle="Rituels naturels, conseils d’application et vertus du karité de Côte d’Ivoire."
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Breadcrumb items={[{ label: 'Conseils' }]} />

        {/* Category filter pills */}
        {categories.length > 0 && (
          <div className="mb-8 flex flex-wrap items-center gap-2.5 pt-2">
            <Link
              href="/conseils"
              className="rounded-lg bg-green px-4 py-1.5 text-xs font-medium text-white"
            >
              Tous les articles
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                href={`/conseils/${cat.slug}`}
                className="rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown transition hover:bg-beige"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        )}

        {articles.length === 0 ? (
          <div className="my-8 rounded-2xl border border-border/80 bg-offwhite p-10 text-center">
            <p className="font-serif text-xl text-brown">Aucun article disponible pour le moment.</p>
          </div>
        ) : (
          <div className="grid gap-6 pb-8 md:grid-cols-3">
            {articles.map((article) => (
              <Link
                key={article.id}
                href={`/conseils/${article.category.slug}/${article.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-offwhite shadow-[0_1px_2px_rgba(73,48,36,0.05)] transition hover:shadow-sm"
              >
                <div className="aspect-[16/10] overflow-hidden bg-beige">
                  <img
                    src={article.coverImage}
                    alt={article.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-sage/50 bg-green-pale px-3 py-0.5 text-[11px] font-medium text-green-dark">
                      {article.category.name}
                    </span>
                    <span className="text-[11px] text-cocoa">
                      {formatDate(article.publishedAt)}
                    </span>
                  </div>
                  <h2 className="mt-3 font-serif text-xl font-semibold leading-snug text-brown group-hover:text-green">
                    {article.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 flex-1 text-xs font-normal leading-relaxed text-brown/85 sm:text-sm">
                    {article.excerpt}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-green">
                    <span>Lire l’article</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
      <NewsletterBanner />
    </SiteShell>
  );
}
