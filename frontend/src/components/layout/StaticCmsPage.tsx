import React from 'react';
import ReactMarkdown from 'react-markdown';
import { apiServerGet } from '@/lib/api-server';
import { formatDate } from '@/lib/format';
import type { StaticPage } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';

export async function StaticCmsPage({
  slug,
  fallbackTitle,
  fallbackContent,
}: {
  slug: string;
  fallbackTitle: string;
  fallbackContent: string;
}) {
  const page = await apiServerGet<StaticPage>(`/api/pages/${encodeURIComponent(slug)}`);

  const title = page?.title || fallbackTitle;
  const content = page?.content || fallbackContent;

  return (
    <SiteShell>
      <PageHero title={title} />
      <div className="mx-auto max-w-4xl px-4 pb-14 sm:px-6">
        <Breadcrumb items={[{ label: title }]} />
        <article className="mt-4 rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm sm:p-10">
          <div className="space-y-4 text-sm font-normal leading-relaxed text-brown/90 [&_h2]:mt-6 [&_h2]:font-serif [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-brown [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-brown">
            <ReactMarkdown>{content}</ReactMarkdown>
          </div>
          {page?.updatedAt && (
            <p className="mt-8 border-t border-border pt-4 text-xs text-cocoa">
              Dernière mise à jour : {formatDate(page.updatedAt)}
            </p>
          )}
        </article>
      </div>
    </SiteShell>
  );
}
