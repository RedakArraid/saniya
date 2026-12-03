'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import {
  COUNTRIES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatDate,
  formatPrice,
} from '@/lib/format';
import { useStore } from '@/components/providers/StoreContext';
import type { OrderDetail } from '@/lib/types';
import { AccountShell } from '@/components/account/AccountShell';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function DetailCommandeClientPage() {
  const params = useParams<{ numero: string }>();
  const numero = params.numero;
  const { user } = useStore();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);

  const orderQuery = useQuery({
    queryKey: ['me-order', numero],
    queryFn: () => apiClient.get<OrderDetail>(`/api/me/orders/${encodeURIComponent(numero)}`),
    enabled: Boolean(user),
  });

  const order = orderQuery.data;

  const canCancel =
    order && (order.status === 'CONFIRMED' || order.status === 'PENDING_PAYMENT');

  const handleCancel = async () => {
    if (!order || cancelling) return;
    if (!window.confirm(`Confirmer l’annulation de la commande ${order.number} ?`)) return;
    setCancelling(true);
    try {
      const updated = await apiClient.post<OrderDetail>(
        `/api/me/orders/${encodeURIComponent(order.number)}/cancel`,
      );
      queryClient.setQueryData(['me-order', numero], updated);
      queryClient.invalidateQueries({ queryKey: ['me-orders'] });
      toast.success('Votre commande a été annulée.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible d’annuler la commande.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <AccountShell>
      <div className="space-y-6">
        <Link
          href="/compte/commandes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brown hover:text-green"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>Retour à mes commandes</span>
        </Link>

        {orderQuery.isLoading ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-8 text-sm text-cocoa">
            Chargement de la commande...
          </div>
        ) : !order ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-8 text-sm text-cocoa">
            Commande introuvable.
          </div>
        ) : (
          <div className="space-y-6 rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-brown">
                  Commande n° {order.number}
                </h2>
                <p className="text-xs text-cocoa">
                  Passée le {formatDate(order.createdAt, true)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge status={order.status} />
                <a
                  href={`/api/me/orders/${encodeURIComponent(order.number)}/invoice`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown hover:bg-beige"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Télécharger la facture</span>
                </a>
                {canCancel && (
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-pink-range px-4 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{cancelling ? 'Annulation...' : 'Annuler'}</span>
                  </button>
                )}
              </div>
            </div>

            {order.trackingNumber && (
              <div className="rounded-xl border border-sage/50 bg-green-pale px-4 py-3 text-sm text-green-dark">
                Numéro de suivi : <strong>{order.trackingNumber}</strong>
              </div>
            )}

            {/* Items */}
            <div>
              <h3 className="mb-3 font-serif text-lg font-semibold text-brown">Produits</h3>
              <div className="divide-y divide-border/60 rounded-xl border border-border/60">
                {order.items.map((it, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-3.5">
                    <img
                      src={it.imageUrl}
                      alt={it.productName}
                      className="h-14 w-14 rounded-lg border border-border/50 bg-cream/30 object-contain p-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-brown">{it.productName}</p>
                      <p className="text-xs text-brown/70">
                        {it.volumeMl} ml · Quantité : {it.quantity}
                      </p>
                    </div>
                    <span className="font-semibold text-brown">
                      {formatPrice(it.unitPriceCents * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals & Address */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-xl bg-beige/50 p-4 text-sm">
                <p className="font-semibold text-brown">Livraison & paiement</p>
                <p className="mt-2">
                  {order.shippingAddress.firstName} {order.shippingAddress.lastName}
                </p>
                <p>{order.shippingAddress.line1}</p>
                <p>
                  {order.shippingAddress.postalCode} {order.shippingAddress.city},{' '}
                  {COUNTRIES.find((c) => c.code === order.shippingAddress.country)?.label ||
                    order.shippingAddress.country}
                </p>
                <p className="mt-2 text-xs text-brown/80">
                  Paiement : {PAYMENT_METHOD_LABELS[order.paymentMethod]} (
                  {PAYMENT_STATUS_LABELS[order.paymentStatus]})
                </p>
              </div>

              <div className="space-y-2 rounded-xl bg-beige/50 p-4 text-sm">
                <div className="flex justify-between">
                  <span>Sous-total</span>
                  <span>{formatPrice(order.subtotalCents)}</span>
                </div>
                {order.discountCents > 0 && (
                  <div className="flex justify-between text-green-dark">
                    <span>Remise</span>
                    <span>-{formatPrice(order.discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Livraison</span>
                  <span>{order.shippingCents === 0 ? 'Offerte' : formatPrice(order.shippingCents)}</span>
                </div>
                {order.codFeeCents > 0 && (
                  <div className="flex justify-between">
                    <span>Frais contre-remboursement</span>
                    <span>{formatPrice(order.codFeeCents)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-brown">
                  <span>Total</span>
                  <span>{formatPrice(order.totalCents)}</span>
                </div>
              </div>
            </div>

            {/* Status Timeline */}
            <div>
              <h3 className="mb-3 font-serif text-lg font-semibold text-brown">
                Suivi des étapes
              </h3>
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
          </div>
        )}
      </div>
    </AccountShell>
  );
}
