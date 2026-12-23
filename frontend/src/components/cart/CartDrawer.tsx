'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Lock, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';
import { formatPrice } from '@/lib/format';
import { QuantityStepper } from '@/components/ui/QuantityStepper';

export function CartDrawer() {
  const {
    cart,
    isCartDrawerOpen,
    closeCartDrawer,
    updateCartItem,
    removeCartItem,
  } = useStore();

  useEffect(() => {
    if (!isCartDrawerOpen || typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeCartDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isCartDrawerOpen, closeCartDrawer]);

  if (!isCartDrawerOpen) return null;

  const items = cart?.items ?? [];
  const threshold = cart?.freeShippingThresholdCents ?? 5900;
  const subtotal = cart?.subtotalCents ?? 0;
  const remaining =
    cart?.freeShippingRemainingCents ?? Math.max(0, threshold - subtotal);
  const progressPct = Math.min(
    100,
    Math.round((subtotal / Math.max(1, threshold)) * 100),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Votre panier"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-brown/45 backdrop-blur-[1px]"
        onClick={closeCartDrawer}
        aria-hidden="true"
      />

      {/* Panel */}
      <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-cream shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-offwhite px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-green" strokeWidth={1.5} />
            <h2 className="font-serif text-xl font-semibold text-brown">
              Mon panier{' '}
              <span className="font-sans text-sm font-normal text-cocoa">
                ({cart?.itemCount ?? 0})
              </span>
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fermer le panier"
            onClick={closeCartDrawer}
            className="rounded-full p-2 text-brown transition hover:bg-beige"
          >
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Free shipping banner */}
        {items.length > 0 && (
          <div className="border-b border-border/70 bg-green-pale/70 px-5 py-3">
            <div className="flex items-center justify-between text-xs font-medium text-brown">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-green-dark" strokeWidth={1.5} />
                {remaining === 0
                  ? 'Livraison offerte débloquée !'
                  : `Plus que ${formatPrice(remaining)} pour la livraison offerte`}
              </span>
              <span className="font-semibold text-green-dark">{progressPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-offwhite">
              <div
                className="h-full rounded-full bg-green transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <ShoppingBag className="h-12 w-12 text-cocoa/50" strokeWidth={1.5} />
              <p className="mt-4 font-serif text-xl font-semibold text-brown">
                Votre panier est vide
              </p>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-cocoa">
                Ajoutez nos chantillys de karité et soins naturels pour commencer votre commande.
              </p>
              <Link
                href="/boutique"
                onClick={closeCartDrawer}
                className="mt-5 inline-flex rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
              >
                Découvrir la boutique
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {items.map((item) => {
                const lineKey = item.id || `${item.productId}-${item.variantId || 'base'}`;
                const targetId = item.id || item.productId;
                return (
                <div key={lineKey} className="flex gap-3.5 py-4">
                  <Link
                    href={`/produit/${encodeURIComponent(item.slug)}`}
                    onClick={closeCartDrawer}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-[#FBEBEC] p-1"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-contain"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/produit/${encodeURIComponent(item.slug)}`}
                          onClick={closeCartDrawer}
                          className="block truncate text-sm font-semibold text-brown hover:text-green"
                        >
                          {item.name}
                        </Link>
                        {item.variantName && (
                          <p className="text-[11px] font-medium text-green-dark">
                            {item.variantName}
                          </p>
                        )}
                        <p className="text-xs text-cocoa">
                          {item.volumeMl} ml ·{' '}
                          {item.isOnSale && item.originalUnitPriceCents ? (
                            <>
                              <span className="mr-1 line-through opacity-75">
                                {formatPrice(item.originalUnitPriceCents)}
                              </span>
                              <span className="font-semibold text-green-dark">
                                {formatPrice(item.unitPriceCents)}
                              </span>
                            </>
                          ) : (
                            formatPrice(item.unitPriceCents)
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Supprimer ${item.name}`}
                        onClick={() => removeCartItem(targetId)}
                        className="rounded-lg p-1 text-brown/60 transition hover:bg-pink-range hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <QuantityStepper
                        size="sm"
                        value={item.quantity}
                        min={1}
                        max={Math.max(1, item.stock)}
                        onChange={(next) => updateCartItem(targetId, next)}
                      />
                      <span className="text-sm font-semibold text-brown">
                        {formatPrice(item.lineTotalCents)}
                      </span>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-border bg-offwhite px-5 py-4">
            {cart?.promoHint && (
              <div className="mb-3 rounded-xl border border-caramel/50 bg-yellow-range/70 px-3.5 py-2 text-xs font-medium text-brown">
                {cart.promoHint}
              </div>
            )}
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-brown">
                <span>Sous-total</span>
                <span className="font-semibold">{formatPrice(subtotal)}</span>
              </div>
              {cart && cart.discountCents > 0 && (
                <div className="flex justify-between text-green-dark">
                  <span>
                    {cart.promo?.isAutoApplied ? 'Offre auto' : 'Remise'} (
                    {cart.promo?.label || cart.promo?.code})
                  </span>
                  <span className="font-semibold">
                    -{formatPrice(cart.discountCents)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-xs text-cocoa">
                <span>Livraison estimée</span>
                <span className="font-medium text-brown">
                  {cart?.shippingEstimateCents === 0
                    ? 'Offerte'
                    : formatPrice(cart?.shippingEstimateCents ?? 690)}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-border/70 pt-2">
                <span className="font-serif text-lg font-semibold text-brown">
                  Total
                </span>
                <span className="text-xl font-semibold text-brown">
                  {formatPrice(cart?.totalCents ?? subtotal)}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <Link
                href="/commande"
                onClick={closeCartDrawer}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-green px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark"
              >
                <Lock className="h-4 w-4" strokeWidth={1.5} />
                <span>Payer maintenant →</span>
              </Link>
              <Link
                href="/panier"
                onClick={closeCartDrawer}
                className="flex w-full items-center justify-center rounded-lg border border-border bg-cream px-5 py-2.5 text-xs font-semibold text-brown transition hover:bg-beige"
              >
                Voir le panier complet
              </Link>
              <button
                type="button"
                onClick={closeCartDrawer}
                className="w-full py-1 text-center text-xs font-medium text-cocoa underline-offset-4 hover:text-brown hover:underline"
              >
                Continuer mes achats
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
