'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Lock, ShoppingBag, Tag, Trash2, Truck, X } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { formatPrice } from '@/lib/format';
import { useStore } from '@/components/providers/StoreContext';
import type { PaginatedResponse, ProductCard } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { ProductCarousel } from '@/components/ui/ProductCarousel';

export default function PanierPage() {
  const {
    cart,
    isCartLoading,
    updateCartItem,
    removeCartItem,
    clearCart,
    applyPromo,
    removePromo,
  } = useStore();
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);

  const suggestionsQuery = useQuery({
    queryKey: ['cart-suggestions'],
    queryFn: () =>
      apiClient.get<PaginatedResponse<ProductCard>>('/api/products?limit=8&sort=popularity'),
    staleTime: 60_000,
  });

  const items = cart?.items ?? [];
  const threshold = cart?.freeShippingThresholdCents ?? 5900;
  const subtotal = cart?.subtotalCents ?? 0;
  const remaining = cart?.freeShippingRemainingCents ?? Math.max(0, threshold - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / Math.max(1, threshold)) * 100));

  const cartIds = new Set(items.map((i) => i.productId));
  const suggestions = (suggestionsQuery.data?.items ?? []).filter((p) => !cartIds.has(p.id));

  const handlePromoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCodeInput.trim()) return;
    setApplyingPromo(true);
    try {
      await applyPromo(promoCodeInput.trim().toUpperCase());
      setPromoCodeInput('');
    } finally {
      setApplyingPromo(false);
    }
  };

  return (
    <SiteShell>
      <PageHero
        title="Votre Panier"
        subtitle="Vérifiez vos produits avant de finaliser votre commande."
        align="left"
      />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {isCartLoading ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-10 text-center text-sm text-cocoa">
            Chargement de votre panier...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-12 text-center shadow-sm">
            <ShoppingBag className="mx-auto h-12 w-12 text-cocoa/60" strokeWidth={1.5} />
            <h2 className="mt-4 font-serif text-2xl font-semibold text-brown">
              Votre panier est vide
            </h2>
            <p className="mt-2 text-sm text-cocoa">
              Découvrez nos chantillys de karité naturelles pour la peau et les cheveux.
            </p>
            <Link
              href="/boutique"
              className="mt-6 inline-flex rounded-lg bg-green px-7 py-3 text-sm font-medium text-white hover:bg-green-dark"
            >
              Découvrir la boutique
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            {/* Cart Table */}
            <div className="min-w-0">
              <div className="overflow-hidden rounded-2xl border border-border/80 bg-offwhite shadow-sm">
                <div className="hidden grid-cols-12 border-b border-border/70 bg-cream/60 px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-cocoa sm:grid">
                  <div className="col-span-5">Produit</div>
                  <div className="col-span-2 text-center">Prix</div>
                  <div className="col-span-3 text-center">Quantité</div>
                  <div className="col-span-2 text-right">Total</div>
                </div>

                <div className="divide-y divide-border/60">
                  {items.map((item) => {
                    const lineKey = item.id || `${item.productId}-${item.variantId || 'base'}`;
                    const targetId = item.id || item.productId;
                    return (
                    <div
                      key={lineKey}
                      className="grid items-center gap-4 px-4 py-4 sm:grid-cols-12 sm:px-6"
                    >
                      <div className="flex items-center gap-4 sm:col-span-5">
                        <Link
                          href={`/produit/${encodeURIComponent(item.slug)}`}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-[#FBEBEC] p-1"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-full w-full object-contain"
                          />
                        </Link>
                        <div className="min-w-0">
                          <Link
                            href={`/produit/${encodeURIComponent(item.slug)}`}
                            className="font-semibold text-brown hover:text-green"
                          >
                            {item.name}
                          </Link>
                          {item.variantName && (
                            <p className="text-xs font-medium text-green-dark">
                              {item.variantName}
                            </p>
                          )}
                          <p className="mt-0.5 text-xs text-cocoa">{item.volumeMl} ml</p>
                          <p className="mt-1 text-xs font-semibold text-brown sm:hidden">
                            {formatPrice(item.unitPriceCents)} · Total :{' '}
                            {formatPrice(item.lineTotalCents)}
                          </p>
                        </div>
                      </div>

                      <div className="hidden whitespace-nowrap text-center text-sm font-semibold text-brown sm:col-span-2 sm:block">
                        {item.isOnSale && item.originalUnitPriceCents ? (
                          <div className="flex flex-col items-center leading-tight">
                            <span className="text-xs font-normal text-cocoa line-through">
                              {formatPrice(item.originalUnitPriceCents)}
                            </span>
                            <span className="text-green-dark">
                              {formatPrice(item.unitPriceCents)}
                            </span>
                          </div>
                        ) : (
                          formatPrice(item.unitPriceCents)
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3 sm:col-span-3 sm:justify-center">
                        <QuantityStepper
                          size="sm"
                          value={item.quantity}
                          min={1}
                          max={Math.max(1, item.stock)}
                          onChange={(next) => updateCartItem(targetId, next)}
                        />
                        <button
                          type="button"
                          aria-label={`Supprimer ${item.name}`}
                          onClick={() => removeCartItem(targetId)}
                          className="rounded-lg p-1.5 text-brown/60 hover:bg-pink-range hover:text-red-700 sm:hidden"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>

                      <div className="hidden items-center justify-end gap-1.5 sm:col-span-2 sm:flex">
                        <span className="whitespace-nowrap text-sm font-semibold text-brown">
                          {formatPrice(item.lineTotalCents)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Supprimer ${item.name}`}
                          onClick={() => removeCartItem(targetId)}
                          className="rounded-lg p-1.5 text-brown/60 transition hover:bg-pink-range hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <Link
                  href="/boutique"
                  className="inline-flex items-center gap-2 text-sm font-medium text-brown hover:text-green"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                  <span>Continuer mes achats</span>
                </Link>

                <button
                  type="button"
                  onClick={() => clearCart()}
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-offwhite px-4 py-2 text-xs font-medium text-brown shadow-sm transition hover:bg-beige sm:text-sm"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                  <span>Vider le panier</span>
                </button>
              </div>
            </div>

            {/* Summary */}
            <div>
              <div className="rounded-2xl border border-border/80 bg-beige/55 p-4 shadow-sm sm:p-6 lg:sticky lg:top-24">
                <h2 className="font-serif text-2xl font-semibold text-brown">Récapitulatif</h2>

                <div className="mt-5 space-y-2.5 text-sm">
                  <div className="flex justify-between text-brown">
                    <span>
                      Sous-total ({cart?.itemCount ?? 0} article{(cart?.itemCount ?? 0) > 1 ? 's' : ''})
                    </span>
                    <span className="font-semibold text-brown">{formatPrice(subtotal)}</span>
                  </div>

                  {cart && cart.discountCents > 0 && (
                    <div className="flex justify-between text-green-dark">
                      <span>
                        {cart.promo?.isAutoApplied ? 'Offre auto' : 'Remise'} (
                        {cart.promo?.label || cart.promo?.code})
                      </span>
                      <span className="font-semibold">-{formatPrice(cart.discountCents)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-brown">
                    <span>Livraison</span>
                    <span className="font-semibold text-brown">
                      {cart?.shippingEstimateCents === 0
                        ? 'Offerte'
                        : formatPrice(cart?.shippingEstimateCents ?? 490)}
                    </span>
                  </div>
                </div>

                {/* Free shipping progress */}
                <div className="mt-5 rounded-xl border border-sage/50 bg-green-pale p-4 text-center">
                  <div className="flex items-center justify-center gap-2 text-xs font-semibold text-brown sm:text-sm">
                    <Truck className="h-4 w-4 text-green-dark" strokeWidth={1.5} />
                    <span>Livraison offerte dès {formatPrice(threshold)}</span>
                  </div>
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-offwhite">
                    <div
                      className="h-full rounded-full bg-green transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-cocoa">
                    {remaining === 0
                      ? 'Livraison offerte débloquée !'
                      : `Plus que ${formatPrice(remaining)} pour bénéficier de la livraison offerte !`}
                  </p>
                </div>

                {cart?.promoHint && (
                  <div className="mt-4 rounded-xl border border-caramel/50 bg-yellow-range/70 px-3.5 py-2.5 text-xs font-medium text-brown">
                    {cart.promoHint}
                  </div>
                )}

                {/* Promo code */}
                <div className="mt-5 border-t border-border/70 pt-4">
                  {cart?.promo && !cart.promo.isAutoApplied ? (
                    <div className="flex items-center justify-between rounded-xl border border-green/40 bg-offwhite px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2 font-semibold text-green-dark">
                        <Tag className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>
                          Code {cart.promo.code} appliqué
                          {cart.promo.label ? ` (${cart.promo.label})` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Retirer le code promo ${cart.promo.code}`}
                        onClick={() => removePromo()}
                        className="inline-flex items-center gap-1 text-brown/70 hover:text-red-700"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>Retirer</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cart?.promo?.isAutoApplied && (
                        <div className="flex items-center gap-2 rounded-xl border border-green/40 bg-green-pale/70 px-3.5 py-2 text-xs font-semibold text-green-dark">
                          <Tag className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                          <span>
                            Offre automatique appliquée : {cart.promo.label || cart.promo.code}
                          </span>
                        </div>
                      )}
                      <form onSubmit={handlePromoSubmit} className="flex gap-2">
                        <input
                          type="text"
                          aria-label="Code promo"
                          value={promoCodeInput}
                          onChange={(e) => setPromoCodeInput(e.target.value)}
                          placeholder="Code promo (ex: BIENVENUE10)"
                          className="min-w-0 flex-1 rounded-lg border border-border bg-offwhite px-3 py-2 text-xs text-brown placeholder:text-cocoa/60 focus:border-green focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={applyingPromo || !promoCodeInput.trim()}
                          className="shrink-0 rounded-lg bg-brown px-3 py-2 text-xs font-medium text-white hover:bg-brown-dark disabled:opacity-50"
                        >
                          {applyingPromo ? '...' : 'Appliquer'}
                        </button>
                      </form>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-baseline justify-between border-t border-border/70 pt-4">
                  <span className="font-serif text-xl font-semibold text-brown">Total</span>
                  <span className="text-2xl font-semibold text-brown">
                    {formatPrice(cart?.totalCents ?? subtotal)}
                  </span>
                </div>

                <Link
                  href="/commande"
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-green px-6 py-3.5 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark"
                >
                  <Lock className="h-4 w-4" strokeWidth={1.5} />
                  <span>Passer à la commande →</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      <ReassuranceBar variant={5} />

      {suggestions.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-12 pt-4 sm:px-6">
          <SectionTitle className="mb-8">Vous aimerez aussi</SectionTitle>
          <ProductCarousel products={suggestions} />
        </section>
      )}
    </SiteShell>
  );
}
