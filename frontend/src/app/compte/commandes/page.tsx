'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { formatDate, formatPrice } from '@/lib/format';
import { useStore } from '@/components/providers/StoreContext';
import type { OrderSummary } from '@/lib/types';
import { AccountShell } from '@/components/account/AccountShell';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function MesCommandesPage() {
  const { user } = useStore();

  const ordersQuery = useQuery({
    queryKey: ['me-orders'],
    queryFn: () => apiClient.get<OrderSummary[]>('/api/me/orders'),
    enabled: Boolean(user),
  });

  const orders = ordersQuery.data ?? [];

  return (
    <AccountShell>
      <div className="rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
        <h2 className="font-serif text-2xl font-semibold text-brown">Mes commandes</h2>

        {ordersQuery.isLoading ? (
          <p className="mt-4 text-sm text-cocoa">Chargement de vos commandes...</p>
        ) : orders.length === 0 ? (
          <div className="mt-6 rounded-xl bg-cream/60 p-8 text-center">
            <Package className="mx-auto h-10 w-10 text-cocoa/50" strokeWidth={1.5} />
            <p className="mt-3 text-sm text-cocoa">
              Vous n’avez pas encore passé de commande.
            </p>
            <Link
              href="/boutique"
              className="mt-4 inline-flex rounded-lg bg-green px-6 py-2 text-xs font-medium text-white hover:bg-green-dark"
            >
              Découvrir la boutique
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-cream/35 p-4"
              >
                <div className="flex items-center gap-4">
                  <div className="flex -space-x-2">
                    {order.items.slice(0, 3).map((it, idx) => (
                      <img
                        key={idx}
                        src={it.imageUrl}
                        alt={it.productName}
                        className="h-14 w-14 rounded-lg border border-border bg-offwhite object-contain p-0.5"
                      />
                    ))}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-brown">
                      Commande n° {order.number}
                    </p>
                    <p className="text-xs text-cocoa">
                      Passée le {formatDate(order.createdAt)} · <span className="font-semibold text-brown">{formatPrice(order.totalCents)}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <StatusBadge status={order.status} />
                  <Link
                    href={`/compte/commandes/${order.number}`}
                    className="rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown hover:bg-beige"
                  >
                    Voir le détail
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AccountShell>
  );
}
