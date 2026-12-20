'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Bell, Heart, ShoppingCart } from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';
import { formatPrice, cn } from '@/lib/format';
import { getProductAccent } from '@/lib/product-colors';
import type { ActiveOffer, ProductCard as ProductCardType } from '@/lib/types';

export function findProductOffer(
  offers: ActiveOffer[] | undefined,
  product: { id: string; range?: { slug?: string } },
): ActiveOffer | null {
  if (!offers?.length) return null;
  return (
    offers.find((o) => {
      if (o.scope === 'PRODUCTS') {
        return Array.isArray(o.productIds) && o.productIds.includes(product.id);
      }
      if (o.scope === 'RANGE') {
        return Boolean(o.rangeSlug && o.rangeSlug === product.range?.slug);
      }
      return o.scope === 'ALL';
    }) ?? null
  );
}

export function ProductCard({
  product,
  compact = false,
}: {
  product: ProductCardType;
  compact?: boolean;
}) {
  const { settings, addToCart, isFavorite, toggleFavorite } = useStore();
  const [adding, setAdding] = useState(false);

  const fav = isFavorite(product.id);
  const comingSoon = Boolean(product.isComingSoon);
  const outOfStock = !comingSoon && product.stock <= 0;
  const threshold = product.lowStockThreshold ?? settings.lowStockThreshold ?? 5;
  const lowStock = !comingSoon && product.stock > 0 && product.stock <= threshold;
  const accent = getProductAccent(product.slug, product.range?.slug);
  const productHref = `/produit/${encodeURIComponent(product.slug)}`;
  const activeOffer = findProductOffer(settings.activeOffers, product);
  const activeVariants = (product.variants ?? []).filter((v) => v.isActive !== false);
  const hasMultipleVariants = activeVariants.length > 1;
  const effectivePrice = product.effectivePriceCents ?? product.priceCents;
  const isOnSale = Boolean(product.isOnSale && effectivePrice < product.priceCents);
  const salePct = isOnSale
    ? Math.max(1, Math.round(((product.priceCents - effectivePrice) / product.priceCents) * 100))
    : 0;
  const displayPrice = hasMultipleVariants
    ? (product.minEffectivePriceCents ?? effectivePrice)
    : effectivePrice;
  const unitPricePer100Ml =
    product.showUnitPrice && product.volumeMl > 0
      ? Math.round((displayPrice / product.volumeMl) * 100)
      : null;

  const handleAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (comingSoon || outOfStock || adding) return;
    setAdding(true);
    try {
      await addToCart(product.id, 1);
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group flex flex-col items-center text-center">
      <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-2xl border border-border/80 bg-[#FBEBEC] p-3 shadow-[0_1px_2px_rgba(73,48,36,0.05)] transition group-hover:shadow-sm">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1"
          style={{ backgroundColor: accent }}
        />
        <Link href={productHref} className="block h-full w-full">
          <img
            src={product.imageUrl}
            alt={`${product.name} — ${product.range?.name || 'Saniya Beauty'} (${product.volumeMl} ml)`}
            className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-105"
          />
        </Link>

        <button
          type="button"
          aria-label={
            fav
              ? `Retirer ${product.name} des favoris`
              : `Ajouter ${product.name} aux favoris`
          }
          aria-pressed={fav}
          onClick={() => toggleFavorite(product.id, product.name)}
          className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-cream/90 text-brown shadow-sm transition hover:scale-105 hover:bg-offwhite"
        >
          <Heart
            className={cn(
              'h-4 w-4 transition',
              fav ? 'fill-brown text-brown' : 'text-brown/80',
            )}
            strokeWidth={1.5}
          />
        </button>

        {comingSoon ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-caramel px-2.5 py-0.5 text-[11px] font-semibold text-white">
            Bientôt disponible
          </span>
        ) : outOfStock ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-brown px-2.5 py-0.5 text-[11px] font-semibold text-white">
            Rupture de stock
          </span>
        ) : activeOffer ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-green px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
            {activeOffer.label}
          </span>
        ) : isOnSale && !hasMultipleVariants ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-cocoa px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
            -{salePct} %
          </span>
        ) : null}

        {lowStock && (
          <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-yellow-range px-2.5 py-0.5 text-[11px] font-medium text-brown shadow-sm">
            Plus que {product.stock} en stock
          </span>
        )}
      </div>

      <Link
        href={productHref}
        className={cn(
          'font-semibold text-brown hover:text-green',
          compact
            ? 'line-clamp-2 min-h-[2.5rem] text-sm leading-snug'
            : 'line-clamp-1 text-sm sm:text-[15px]',
        )}
      >
        {product.name}
      </Link>

      <div className="mt-0.5 flex flex-wrap items-baseline justify-center gap-1.5">
        {hasMultipleVariants ? (
          <p className="text-base font-semibold text-brown sm:text-lg">
            <span className="mr-1 text-xs font-normal text-cocoa">À partir de</span>
            {formatPrice(displayPrice)}
          </p>
        ) : isOnSale ? (
          <>
            <span className="text-xs text-cocoa line-through sm:text-sm">
              {formatPrice(product.priceCents)}
            </span>
            <span className="text-base font-semibold text-green-dark sm:text-lg">
              {formatPrice(effectivePrice)}
            </span>
          </>
        ) : (
          <p className="text-base font-semibold text-brown sm:text-lg">
            {formatPrice(product.priceCents)}
          </p>
        )}
      </div>

      {unitPricePer100Ml !== null && (
        <p className="text-[11px] text-cocoa">
          {formatPrice(unitPricePer100Ml)} / 100 ml
        </p>
      )}

      {comingSoon ? (
        <Link
          href={`${productHref}#alerte-dispo`}
          className={cn(
            'mt-2.5 inline-flex w-full max-w-[200px] items-center justify-center whitespace-nowrap rounded-lg border border-caramel/50 bg-beige py-2 text-[11px] font-medium text-brown shadow-sm transition hover:bg-brown hover:text-white sm:text-[13px]',
            compact ? 'gap-1.5 px-2.5 sm:px-3' : 'gap-1.5 px-2.5 sm:gap-2 sm:px-4',
          )}
        >
          <Bell className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>Bientôt · Me prévenir</span>
        </Link>
      ) : outOfStock ? (
        <Link
          href={`${productHref}#alerte-dispo`}
          className={cn(
            'mt-2.5 inline-flex w-full max-w-[200px] items-center justify-center whitespace-nowrap rounded-lg border border-brown/30 bg-beige py-2 text-[11px] font-medium text-brown shadow-sm transition hover:bg-brown hover:text-white sm:text-[13px]',
            compact ? 'gap-1.5 px-2.5 sm:px-3' : 'gap-1.5 px-2.5 sm:gap-2 sm:px-4',
          )}
        >
          <Bell className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>Demander le retour</span>
        </Link>
      ) : hasMultipleVariants ? (
        <Link
          href={productHref}
          className={cn(
            'mt-2.5 inline-flex w-full max-w-[200px] items-center justify-center whitespace-nowrap rounded-lg bg-green py-2 text-[11px] font-medium text-white shadow-sm transition hover:bg-green-dark sm:text-[13px]',
            compact ? 'gap-1.5 px-2.5 sm:px-3' : 'gap-1.5 px-2.5 sm:gap-2 sm:px-4',
          )}
        >
          <span>Choisir une option</span>
        </Link>
      ) : (
        <button
          type="button"
          disabled={adding}
          aria-label={`Ajouter ${product.name} au panier`}
          onClick={handleAdd}
          className={cn(
            'mt-2.5 inline-flex w-full max-w-[200px] items-center justify-center whitespace-nowrap rounded-lg bg-green py-2 text-[11px] font-medium text-white shadow-sm transition hover:bg-green-dark disabled:cursor-not-allowed disabled:bg-border disabled:text-brown/50 sm:text-[13px]',
            compact ? 'gap-1.5 px-2.5 sm:px-3' : 'gap-1.5 px-2.5 sm:gap-2 sm:px-4',
          )}
        >
          <ShoppingCart className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>{adding ? 'Ajout...' : 'Ajouter au panier'}</span>
        </button>
      )}
    </article>
  );
}
