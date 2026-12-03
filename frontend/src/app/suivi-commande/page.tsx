'use client';

import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Download, PackageSearch, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { ORDER_STATUS_LABELS, formatDate, formatPrice } from '@/lib/format';
import type { OrderDetail } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function SuiviCommandePage() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('numero') || '');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<OrderDetail | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || !email.trim()) return;
    setLoading(true);
    try {
      const res = await apiClient.post<OrderDetail>('/api/orders/track', {
        orderNumber: orderNumber.trim().toUpperCase(),
        email: email.trim(),
      });
      setOrder(res);
    } catch (err) {
      setOrder(null);
      toast.error(
        err instanceof Error ? err.message : 'Aucune commande trouvée avec ces informations.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteShell>
      <PageHero
        title="Suivi de commande"
        subtitle="Suivez l'avancement de votre colis en temps réel."
      />
      <div className="mx-auto max-w-4xl px-4 pb-14 sm:px-6">
        <Breadcrumb items={[{ label: 'Suivi de commande' }]} />

        <form
          onSubmit={handleTrack}
          className="mt-4 rounded-2xl border border-border/80 bg-beige/55 p-6 shadow-sm sm:p-8"
        >
          <div className="flex items-center gap-2.5">
            <PackageSearch className="h-5 w-5 text-green" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl font-semibold text-brown">
              Retrouver ma commande
            </h2>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-brown">
                Numéro de commande *
              </label>
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="Ex : SB2026-00458"
                className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">
                Adresse e-mail utilisée *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="votre@email.com"
                className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-green px-7 py-2.5 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
          >
            <Truck className="h-4 w-4" strokeWidth={1.5} />
            <span>{loading ? 'Recherche...' : 'Suivre ma commande'}</span>
          </button>
        </form>

        {order && (
          <div className="mt-8 space-y-6 rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h3 className="font-serif text-xl font-semibold text-brown">
                  Commande n° {order.number}
                </h3>
                <p className="text-xs text-cocoa">
                  Passée le {formatDate(order.createdAt, true)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={order.status} />
                <a
                  href={`/api/orders/${encodeURIComponent(order.number)}/invoice${
                    order.guestAccessToken
                      ? `?token=${encodeURIComponent(order.guestAccessToken)}`
                      : ''
                  }`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-offwhite px-3.5 py-1.5 text-xs font-medium text-brown hover:bg-beige"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Facture</span>
                </a>
              </div>
            </div>

            {order.trackingNumber && (
              <div className="rounded-xl border border-sage/50 bg-green-pale px-4 py-3 text-sm text-green-dark">
                Numéro de suivi transporteur : <strong>{order.trackingNumber}</strong>
              </div>
            )}

            <div>
              <h4 className="mb-3 font-serif text-lg font-semibold text-brown">
                Historique d’expédition
              </h4>
              <ol className="space-y-3 border-l-2 border-green/40 pl-4">
                {(order.statusHistory ?? []).map((hist, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-green" />
                    <p className="text-sm font-semibold text-brown">
                      {ORDER_STATUS_LABELS[hist.status] ?? hist.status}
                    </p>
                    {hist.note && <p className="text-xs text-brown/80">{hist.note}</p>}
                    <p className="text-[11px] text-brown/60">{formatDate(hist.createdAt, true)}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="border-t border-border pt-4">
              <h4 className="mb-3 font-serif text-lg font-semibold text-brown">Articles</h4>
              <div className="space-y-2">
                {order.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm">
                    <span>
                      {it.productName} ({it.volumeMl} ml) × {it.quantity}
                    </span>
                    <span className="font-semibold text-brown">
                      {formatPrice(it.unitPriceCents * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between border-t border-border pt-3 text-base font-bold text-brown">
                <span>Total</span>
                <span>{formatPrice(order.totalCents)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
