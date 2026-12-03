import React from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { apiServerGet } from '@/lib/api-server';
import type { SearchResponse } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { ProductCard } from '@/components/ui/ProductCard';
import { SectionTitle } from '@/components/ui/SectionTitle';

export default async function RecherchePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  const query = q.trim();
  const results = query
    ? await apiServerGet<SearchResponse>(`/api/search?q=${encodeURIComponent(query)}`)
    : null;

  const products = results?.products ?? [];
  const articles = results?.articles ?? [];

  return (
    <SiteShell>
      <PageHero
        title="Recherche"
        subtitle={
          query
            ? `Résultats pour « ${query} »`
            : 'Recherchez un soin, un ingrédient ou un conseil beauté.'
        }
      />

      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <Breadcrumb items={[{ label: 'Recherche' }]} />

        <form action="/recherche" method="GET" className="mx-auto my-6 flex max-w-xl gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
            <input
              type="search"
              name="q"
              aria-label="Rechercher un produit, un ingrédient ou un conseil"
              defaultValue={query}
              placeholder="Chantilly, mangue, karité, cheveux..."
              className="w-full rounded-lg border border-border bg-offwhite py-2.5 pl-10 pr-4 text-sm text-brown focus:border-green focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            Rechercher
          </button>
        </form>

        {query && (
          <div className="space-y-12 pt-4">
            <section>
              <SectionTitle className="mb-6">Produits ({products.length})</SectionTitle>
              {products.length === 0 ? (
                <p className="text-center text-sm text-cocoa">
                  Aucun produit trouvé pour cette recherche.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
                  {products.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
            </section>

            <section>
              <SectionTitle className="mb-6">Conseils beauté ({articles.length})</SectionTitle>
              {articles.length === 0 ? (
                <p className="text-center text-sm text-cocoa">
                  Aucun article trouvé pour cette recherche.
                </p>
              ) : (
                <div className="grid gap-6 md:grid-cols-3">
                  {articles.map((article) => (
                    <Link
                      key={article.id}
                      href={`/conseils/${article.category.slug}/${article.slug}`}
                      className="group rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm transition"
                    >
                      <span className="rounded-full border border-sage/50 bg-green-pale px-3 py-0.5 text-[11px] font-medium text-green-dark">
                        {article.category.name}
                      </span>
                      <h3 className="mt-3 font-serif text-lg font-semibold text-brown group-hover:text-green">
                        {article.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-xs font-normal text-cocoa">{article.excerpt}</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-green">
                        Lire <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
