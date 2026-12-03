'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { formatPrice } from '@/lib/format';
import type { Facets, PaginatedResponse, ProductCard as ProductCardType, Range } from '@/lib/types';
import { ProductCard } from '@/components/ui/ProductCard';

const SORT_OPTIONS = [
  { value: 'popularity', label: 'Popularité' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'newest', label: 'Nouveautés' },
  { value: 'rating', label: 'Mieux notés' },
];

export function ShopCatalogClient({
  fixedRangeSlug,
  initialFacets,
  initialRanges,
  initialProducts,
}: {
  fixedRangeSlug?: string;
  initialFacets: Facets | null;
  initialRanges: Range[];
  initialProducts: ProductCardType[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const minFacetPrice = initialFacets?.price.min ?? 1290;
  const maxFacetPrice = initialFacets?.price.max ?? 1890;

  const [selectedRanges, setSelectedRanges] = useState<string[]>(() => {
    if (fixedRangeSlug) return [fixedRangeSlug];
    const g = searchParams.get('gamme');
    return g ? g.split(',').filter(Boolean) : [];
  });
  const [selectedNeeds, setSelectedNeeds] = useState<string[]>(() => {
    const b = searchParams.get('besoin');
    return b ? b.split(',').filter(Boolean) : [];
  });
  const [minPrice, setMinPrice] = useState<number>(() => {
    const p = Number(searchParams.get('minPrix'));
    return Number.isFinite(p) && p >= minFacetPrice ? p : minFacetPrice;
  });
  const [maxPrice, setMaxPrice] = useState<number>(() => {
    const p = Number(searchParams.get('maxPrix'));
    return Number.isFinite(p) && p > 0 && p <= maxFacetPrice ? p : maxFacetPrice;
  });
  const [sort, setSort] = useState<string>(() => searchParams.get('tri') || 'popularity');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync fixedRangeSlug changes
  useEffect(() => {
    if (fixedRangeSlug) {
      setSelectedRanges([fixedRangeSlug]);
    }
  }, [fixedRangeSlug]);

  // Sync URL query params
  useEffect(() => {
    const params = new URLSearchParams();
    if (!fixedRangeSlug && selectedRanges.length > 0) {
      params.set('gamme', selectedRanges.join(','));
    }
    if (selectedNeeds.length > 0) {
      params.set('besoin', selectedNeeds.join(','));
    }
    if (minPrice > minFacetPrice) {
      params.set('minPrix', String(minPrice));
    }
    if (maxPrice < maxFacetPrice) {
      params.set('maxPrix', String(maxPrice));
    }
    if (sort !== 'popularity') {
      params.set('tri', sort);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [
    fixedRangeSlug,
    selectedRanges,
    selectedNeeds,
    minPrice,
    maxPrice,
    sort,
    minFacetPrice,
    maxFacetPrice,
    pathname,
    router,
  ]);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    p.set('limit', '50');
    p.set('sort', sort);
    if (fixedRangeSlug) {
      p.set('range', fixedRangeSlug);
    } else if (selectedRanges.length === 1) {
      p.set('range', selectedRanges[0]);
    } else if (selectedRanges.length > 1) {
      p.set('range', selectedRanges.join(','));
    }
    if (selectedNeeds.length > 0) {
      p.set('needs', selectedNeeds.join(','));
    }
    if (minPrice > minFacetPrice) {
      p.set('minPrice', String(minPrice));
    }
    if (maxPrice < maxFacetPrice) {
      p.set('maxPrice', String(maxPrice));
    }
    return p.toString();
  }, [fixedRangeSlug, selectedRanges, selectedNeeds, minPrice, maxPrice, sort, minFacetPrice, maxFacetPrice]);

  const { data: productsData, isFetching } = useQuery({
    queryKey: ['catalog-products', queryString],
    queryFn: () => apiClient.get<PaginatedResponse<ProductCardType>>(`/api/products?${queryString}`),
    initialData:
      !selectedNeeds.length &&
      (fixedRangeSlug ? selectedRanges[0] === fixedRangeSlug : !selectedRanges.length) &&
      minPrice === minFacetPrice &&
      maxPrice === maxFacetPrice &&
      sort === 'popularity'
        ? { items: initialProducts, total: initialProducts.length, page: 1, limit: 50 }
        : undefined,
    staleTime: 15_000,
  });

  // Client-side multi-range safety if backend only filters single range slug
  const displayedProducts = useMemo(() => {
    const raw = productsData?.items ?? [];
    if (!fixedRangeSlug && selectedRanges.length > 1) {
      return raw.filter((p) => selectedRanges.includes(p.range.slug));
    }
    return raw;
  }, [productsData, fixedRangeSlug, selectedRanges]);

  const toggleRange = (slug: string) => {
    setSelectedRanges((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  const toggleNeed = (slug: string) => {
    setSelectedNeeds((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  const resetFilters = () => {
    if (!fixedRangeSlug) setSelectedRanges([]);
    setSelectedNeeds([]);
    setMinPrice(minFacetPrice);
    setMaxPrice(maxFacetPrice);
    setSort('popularity');
  };

  const hasActiveFilters =
    (!fixedRangeSlug && selectedRanges.length > 0) ||
    selectedNeeds.length > 0 ||
    minPrice > minFacetPrice ||
    maxPrice < maxFacetPrice;

  const shouldGroupByRange = !fixedRangeSlug && sort === 'popularity';

  const groupedRanges = useMemo(() => {
    if (!shouldGroupByRange) return [];
    const rangeMetaMap = new Map(initialRanges.map((r) => [r.slug, r]));
    const order = ['corps', 'cheveux', 'pure'];
    return order
      .map((slug) => {
        const items = displayedProducts.filter((p) => p.range.slug === slug);
        const meta = rangeMetaMap.get(slug);
        return {
          slug,
          name: meta?.name ?? items[0]?.range.name ?? slug,
          subtitle: meta?.subtitle ?? '',
          items,
        };
      })
      .filter((g) => g.items.length > 0);
  }, [shouldGroupByRange, displayedProducts, initialRanges]);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-2 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Mobile Filter Toggle */}
        <div className="flex items-center justify-between lg:hidden">
          <button
            type="button"
            aria-expanded={mobileFiltersOpen}
            aria-controls="catalog-filters"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-offwhite px-4 py-2 text-sm font-medium text-brown shadow-sm"
          >
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
            <span>Filtres</span>
          </button>
          <span className="text-sm font-medium text-cocoa">
            {displayedProducts.length} produit{displayedProducts.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* Left Sidebar */}
        <aside
          id="catalog-filters"
          aria-label="Filtres du catalogue"
          className={`space-y-6 lg:col-span-3 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-2xl border border-border/80 bg-beige/55 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-brown">Filtres</h2>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-green hover:underline"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                  Réinitialiser
                </button>
              )}
            </div>

            {/* Gamme */}
            {!fixedRangeSlug && initialFacets?.ranges && (
              <div className="mt-5 border-t border-border/70 pt-4">
                <h3 className="mb-3 text-sm font-semibold text-brown">Gamme</h3>
                <div className="space-y-2.5">
                  {initialFacets.ranges.map((r) => (
                    <label
                      key={r.slug}
                      className="flex cursor-pointer items-center gap-2.5 text-sm text-brown"
                    >
                      <input
                        type="checkbox"
                        checked={selectedRanges.includes(r.slug)}
                        onChange={() => toggleRange(r.slug)}
                        className="h-4 w-4 rounded border-border text-green accent-green focus:ring-green"
                      />
                      <span className="flex-1">{r.name}</span>
                      <span className="text-xs text-cocoa">({r.count})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Besoin */}
            {initialFacets?.needs && (
              <div className="mt-5 border-t border-border/70 pt-4">
                <h3 className="mb-3 text-sm font-semibold text-brown">Besoin</h3>
                <div className="space-y-2.5">
                  {initialFacets.needs.map((n) => (
                    <label
                      key={n.slug}
                      className="flex cursor-pointer items-center gap-2.5 text-sm text-brown"
                    >
                      <input
                        type="checkbox"
                        checked={selectedNeeds.includes(n.slug)}
                        onChange={() => toggleNeed(n.slug)}
                        className="h-4 w-4 rounded border-border text-green accent-green focus:ring-green"
                      />
                      <span className="flex-1">{n.name}</span>
                      <span className="text-xs text-cocoa">({n.count})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Prix */}
            <div className="mt-5 border-t border-border/70 pt-4">
              <h3 className="mb-3 text-sm font-semibold text-brown">Prix</h3>
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs text-brown/75">
                    <span>Min</span>
                    <span>{formatPrice(minPrice)}</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Prix minimum"
                    min={minFacetPrice}
                    max={maxFacetPrice}
                    step={50}
                    value={minPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setMinPrice(Math.min(val, maxPrice));
                    }}
                    className="w-full accent-green"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-brown/75">
                    <span>Max</span>
                    <span>{formatPrice(maxPrice)}</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Prix maximum"
                    min={minFacetPrice}
                    max={maxFacetPrice}
                    step={50}
                    value={maxPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setMaxPrice(Math.max(val, minPrice));
                    }}
                    className="w-full accent-green"
                  />
                </div>
                <p className="text-center text-xs font-medium text-brown">
                  {formatPrice(minPrice)} — {formatPrice(maxPrice)}
                </p>
              </div>
            </div>
          </div>

          {/* Encart latéral Karité */}
          <div className="overflow-hidden rounded-2xl border border-border/80 bg-beige/55 p-5 text-center">
            <img
              src="/images/karite-bowl-banner.png"
              alt="Le Karité de Côte d'Ivoire"
              className="mx-auto mb-4 h-36 w-full rounded-xl object-cover"
            />
            <h3 className="font-serif text-lg font-semibold leading-snug text-brown">
              Le Karité de Côte d’Ivoire
            </h3>
            <p className="mt-2 text-xs font-normal leading-relaxed text-cocoa">
              Un ingrédient naturel et riche, au cœur de nos soins.
            </p>
            <Link
              href="/a-propos"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brown px-5 py-2 text-xs font-medium text-white transition hover:bg-brown-dark"
            >
              <span>En savoir plus</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </aside>

        {/* Main Products Area */}
        <div className="lg:col-span-9">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <p className="hidden text-sm font-medium text-cocoa lg:block">
              {displayedProducts.length} produit{displayedProducts.length > 1 ? 's' : ''}
              {isFetching && <span className="ml-2 text-xs text-cocoa/70">Mise à jour...</span>}
            </p>

            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="catalog-sort" className="text-xs font-medium text-cocoa sm:text-sm">
                Trier par :
              </label>
              <select
                id="catalog-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="rounded-lg border border-border bg-offwhite px-3.5 py-2 text-xs font-medium text-brown shadow-sm focus:border-green focus:outline-none sm:text-sm"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {displayedProducts.length === 0 ? (
            <div className="rounded-2xl border border-border/80 bg-offwhite p-10 text-center">
              <p className="font-serif text-xl text-brown">
                Aucun soin ne correspond à vos critères.
              </p>
              <p className="mt-2 text-sm text-cocoa">
                Essayez d’élargir votre recherche ou de réinitialiser les filtres.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : shouldGroupByRange && groupedRanges.length > 0 ? (
            <div className="space-y-10">
              {groupedRanges.map((group) => (
                <section key={group.slug}>
                  <div className="mb-5 flex items-baseline gap-3">
                    <h2 className="font-serif text-xl font-semibold text-brown sm:text-2xl">
                      {group.name}
                    </h2>
                    {group.subtitle && (
                      <span className="text-xs text-brown/75 sm:text-sm">
                        – {group.subtitle}
                      </span>
                    )}
                    <span className="hidden h-px flex-1 bg-border sm:block" />
                    <span className="ml-auto text-xs font-medium text-brown/70">
                      {group.items.length} produit{group.items.length > 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                    {group.items.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
              {displayedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
