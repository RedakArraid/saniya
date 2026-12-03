import React, { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { apiServerGet } from '@/lib/api-server';
import { buildPageMetadata } from '@/lib/seo';
import type { ArticleDetail } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHero } from '@/components/ui/PageHero';
import { ArticleRenderer } from '@/components/conseils/ArticleRenderer';

const getArticle = cache(async (slug: string) => {
  return apiServerGet<ArticleDetail>(`/api/articles/${encodeURIComponent(slug)}`);
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categorie: string; slug: string }>;
}): Promise<Metadata> {
  const { categorie, slug } = await params;
  const article = await getArticle(slug);

  if (!article) {
    return buildPageMetadata({
      title: 'Article introuvable',
      path: `/conseils/${categorie}/${slug}`,
      type: 'article',
    });
  }

  return buildPageMetadata({
    title: article.title,
    description: article.excerpt || article.subtitle,
    path: `/conseils/${article.category.slug}/${article.slug}`,
    image: article.coverImage || article.heroImage || '/images/karite-bowl-banner.png',
    imageAlt: article.title,
    type: 'article',
  });
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ categorie: string; slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticle(slug);

  if (!article) {
    notFound();
  }

  return (
    <SiteShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Breadcrumb
          items={[
            { label: 'Conseils', href: '/conseils' },
            { label: article.category.name, href: `/conseils/${article.category.slug}` },
            { label: article.title },
          ]}
        />
      </div>

      <PageHero
        badge={article.category.name}
        title={article.title}
        subtitle={article.subtitle}
        imageSrc={article.heroImage || '/images/karite-bowl-banner.png'}
        align="left"
      />

      <ArticleRenderer article={article} />
    </SiteShell>
  );
}
