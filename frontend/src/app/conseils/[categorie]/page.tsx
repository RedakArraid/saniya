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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categorie: string }>;
}): Promise<Metadata> {
  const { categorie } = await params;
  const categories = (await apiServerGet<ArticleCategory[]>('/api/article-categories')) ?? [];
  const currentCat = categories.find((c) => c.slug === categorie);
  const title = currentCat ? `${currentCat.name} — Conseils beauté` : 'Conseils beauté';

  return buildPageMetadata({
    title,
    description: `Découvrez nos guides, astuces et rituels beauté dans la catégorie ${currentCat?.name || categorie}.`,
    path: `/conseils/${categorie}`,
    image: '/images/karite-bowl-banner.png',
    imageAlt: title,
  });
}

export default async function ConseilsCategoryPage({
  params,
}: {
  params: Promise<{ categorie: string }>;
}) {
  const { categorie } = await params;

  const [categoriesRes, articlesRes] = await Promise.all([
    apiServerGet<ArticleCategory[]>('/api/article-categories'),
    apiServerGet<PaginatedResponse<ArticleSummary>>(
      `/api/articles?category=${encodeURIComponent(categorie)}&limit=20`,
    ),
  ]);

  const categories = categoriesRes ?? [];
  const currentCat = categories.find((c) => c.slug === categorie);
  const articles = articlesRes?.items ?? [];

  return (
    <SiteShell>
      <PageHero
        title={currentCat?.name || 'Conseils beauté'}
        subtitle="Retrouvez nos guides et astuces autour du beurre de karité naturel."
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Breadcrumb
          items={[
            { label: 'Conseils', href: '/conseils' },
            { label: currentCat?.name || categorie },
          ]}
        />

        <div className="mb-8 flex flex-wrap items-center gap-2.5 pt-2">
          <Link
            href="/conseils"
            className="rounded-full border border-border bg-white px-4 py-1.5 text-xs font-medium text-brown transition hover:bg-beige"
          >
            Tous les articles
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/conseils/${cat.slug}`}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                cat.slug === categorie
                  ? 'bg-green text-white'
                  : 'border border-border bg-white text-brown hover:bg-beige'
              }`}
            >
              {cat.name}
            </Link>
          ))}
        </div>

        {articles.length === 0 ? (
          <div className="my-8 rounded-2xl border border-border bg-white p-10 text-center">
            <p className="font-serif text-xl text-brown">
              Aucun article dans cette catégorie pour le moment.
            </p>
            <Link
              href="/conseils"
              className="mt-4 inline-flex rounded-full bg-green px-5 py-2 text-xs font-semibold text-white"
            >
              Voir tous les articles
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 pb-8 md:grid-cols-3">
            {articles.map((article) => (
              <Link
                key={article.id}
                href={`/conseils/${article.category.slug}/${article.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-white shadow-sm transition hover:shadow-md"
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
                    <span className="rounded-full bg-green-pale px-3 py-0.5 text-[11px] font-semibold text-green-dark">
                      {article.category.name}
                    </span>
                    <span className="text-[11px] text-brown/60">
                      {formatDate(article.publishedAt)}
                    </span>
                  </div>
                  <h2 className="mt-3 font-serif text-xl font-semibold leading-snug text-brown group-hover:text-green">
                    {article.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-[#3B2314]/80 sm:text-sm">
                    {article.excerpt}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-green">
                    <span>Lire l’article</span>
                    <ArrowRight className="h-3.5 w-3.5" />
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
