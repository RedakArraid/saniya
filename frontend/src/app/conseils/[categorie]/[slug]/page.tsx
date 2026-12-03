import React from 'react';
import { notFound } from 'next/navigation';
import { apiServerGet } from '@/lib/api-server';
import type { ArticleDetail } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHero } from '@/components/ui/PageHero';
import { ArticleRenderer } from '@/components/conseils/ArticleRenderer';

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ categorie: string; slug: string }>;
}) {
  const { slug } = await params;
  const article = await apiServerGet<ArticleDetail>(`/api/articles/${encodeURIComponent(slug)}`);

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
