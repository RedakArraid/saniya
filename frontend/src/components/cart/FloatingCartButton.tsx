'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { ShoppingCart } from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';
import { formatPrice } from '@/lib/format';

export function FloatingCartButton() {
  const pathname = usePathname();
  const { cart, isCartDrawerOpen, openCartDrawer } = useStore();

  if (!cart || cart.itemCount === 0 || isCartDrawerOpen) return null;

  if (
    pathname.startsWith('/panier') ||
    pathname.startsWith('/commande') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/produit/')
  ) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={openCartDrawer}
      aria-label={`Ouvrir mon panier (${cart.itemCount} article${cart.itemCount > 1 ? 's' : ''})`}
      className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-green px-4 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-green-dark lg:hidden"
    >
      <ShoppingCart className="h-4 w-4 shrink-0" strokeWidth={1.75} />
      <span>
        Panier · {cart.itemCount} · {formatPrice(cart.subtotalCents)}
      </span>
    </button>
  );
}
