'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, RotateCcw, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, formatDate, formatPrice } from '@/lib/format';
import type { OrderDetail, OrderStatus, OrderSummary, PaginatedResponse } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';
import { StatusBadge } from '@/components/ui/StatusBadge';

const ALL_STATUSES: OrderStatus[] = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

export default function AdminCommandesPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('CONFIRMED');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [note, setNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const ordersQuery = useQuery({
    queryKey: ['admin-orders', statusFilter, q, page],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (q.trim()) params.set('q', q.trim());
      params.set('page', String(page));
      return apiClient.get<PaginatedResponse<OrderSummary>>(
        `/api/admin/orders?${params.toString()}`,
      );
    },
  });

  const detailQuery = useQuery({
    queryKey: ['admin-order-detail', selectedOrderNumber],
    queryFn: () =>
      apiClient.get<OrderDetail>(
        `/api/admin/orders/${encodeURIComponent(selectedOrderNumber!)}`,
      ),
    enabled: Boolean(selectedOrderNumber),
  });

  const openOrder = async (number: string) => {
    setSelectedOrderNumber(number);
    setNote('');
    try {
      const detail = await apiClient.get<OrderDetail>(
        `/api/admin/orders/${encodeURIComponent(number)}`,
      );
      setNextStatus(detail.status);
      setTrackingNumber(detail.trackingNumber || '');
    } catch {
      // handled by query
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderNumber) return;
    setUpdating(true);
    try {
      await apiClient.patch(
        `/api/admin/orders/${encodeURIComponent(selectedOrderNumber)}/status`,
        {
          status: nextStatus,
          trackingNumber: trackingNumber.trim() || undefined,
          note: note.trim() || undefined,
        },
      );
      toast.success('Statut de la commande mis à jour.');
      await queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      await queryClient.invalidateQueries({
        queryKey: ['admin-order-detail', selectedOrderNumber],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
    } finally {
      setUpdating(false);
    }
  };

  const handleRefund = async () => {
    if (!selectedOrderNumber) return;
    if (!window.confirm(`Rembourser la commande ${selectedOrderNumber} ?`)) return;
    try {
      await apiClient.post(
        `/api/admin/orders/${encodeURIComponent(selectedOrderNumber)}/refund`,
      );
      toast.success('Remboursement enregistré.');
      await queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      await queryClient.invalidateQueries({
        queryKey: ['admin-order-detail', selectedOrderNumber],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors du remboursement.');
    }
  };

  const orders = ordersQuery.data?.items ?? [];
  const totalPages = ordersQuery.data
    ? Math.max(1, Math.ceil(ordersQuery.data.total / ordersQuery.data.limit))
    : 1;
  const detail = detailQuery.data;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">Commandes</h1>
            <p className="text-sm text-brown/75">
              Suivi, préparation, expédition et remboursements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher n° ou e-mail..."
                className="rounded-xl border border-border bg-offwhite py-2 pl-9 pr-3 text-sm text-brown"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-border bg-offwhite px-3 py-2 text-sm text-brown"
            >
              <option value="">Tous les statuts</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {ORDER_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border/80 bg-offwhite shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
              <tr>
                <th className="px-4 py-3">Commande</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3">Paiement</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-cream/30">
                  <td className="px-4 py-3 font-semibold text-brown">{o.number}</td>
                  <td className="px-4 py-3 text-brown/75">{formatDate(o.createdAt, true)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-brown/80">
                    {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-brown">
                    {formatPrice(o.totalCents)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(o.number)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-offwhite px-3 py-1 text-xs font-medium text-brown hover:bg-beige"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Gérer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown disabled:opacity-40"
            >
              Précédent
            </button>
            <span className="text-xs text-cocoa">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown disabled:opacity-40"
            >
              Suivant
            </button>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrderNumber && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Détails de la commande ${selectedOrderNumber}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-offwhite p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="font-serif text-2xl font-semibold text-brown">
                Commande {selectedOrderNumber}
              </h2>
              <button
                type="button"
                aria-label="Fermer les détails de la commande"
                onClick={() => setSelectedOrderNumber(null)}
                className="rounded-full p-1.5 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            {!detail ? (
              <p className="py-6 text-sm text-brown/70">Chargement...</p>
            ) : (
              <div className="mt-4 space-y-5">
                <div className="grid gap-4 rounded-xl bg-cream/60 p-4 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-brown">Client</p>
                    <p>
                      {detail.shippingAddress.firstName} {detail.shippingAddress.lastName}
                    </p>
                    <p>{detail.email}</p>
                    <p>{detail.phone}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-brown">Adresse de livraison</p>
                    <p>{detail.shippingAddress.line1}</p>
                    <p>
                      {detail.shippingAddress.postalCode} {detail.shippingAddress.city} (
                      {detail.shippingAddress.country})
                    </p>
                    <p className="mt-1 font-medium">
                      Total : {formatPrice(detail.totalCents)} ({PAYMENT_STATUS_LABELS[detail.paymentStatus]})
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 text-sm">
                  {detail.items.map((it, i) => (
                    <div key={i} className="flex justify-between">
                      <span>
                        {it.productName} × {it.quantity}
                      </span>
                      <span className="font-semibold">
                        {formatPrice(it.unitPriceCents * it.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleUpdateStatus} className="space-y-3 border-t border-border pt-4">
                  <h3 className="font-serif text-lg font-semibold text-brown">
                    Mettre à jour le statut
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-brown">Statut</label>
                      <select
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                        className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                      >
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brown">
                        Numéro de suivi
                      </label>
                      <input
                        type="text"
                        value={trackingNumber}
                        onChange={(e) => setTrackingNumber(e.target.value)}
                        placeholder="Ex: COLI9104827FR"
                        className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-brown">
                      Note interne / client
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Ex: Colis expédié via Colissimo"
                      className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    {detail.paymentStatus === 'PAID' && (
                      <button
                        type="button"
                        onClick={handleRefund}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-pink-range px-4 py-2 text-xs font-medium text-red-800 hover:bg-red-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>Rembourser</span>
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={updating}
                      className="ml-auto rounded-lg bg-green px-6 py-2 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
                    >
                      {updating ? 'Mise à jour...' : 'Enregistrer'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
