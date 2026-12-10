'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  ExternalLink,
  Eye,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, formatDate, formatPrice } from '@/lib/format';
import type {
  BoxtalStatus,
  OrderDetail,
  OrderStatus,
  OrderSummary,
  PaginatedResponse,
} from '@/lib/types';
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
  const [includeUnpaid, setIncludeUnpaid] = useState(false);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('CONFIRMED');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [note, setNote] = useState('');
  const [updating, setUpdating] = useState(false);

  // Boxtal state
  const [boxtalOfferCode, setBoxtalOfferCode] = useState('POFR-ColissimoAccess');
  const [boxtalWeightKg, setBoxtalWeightKg] = useState('0.5');
  const [boxtalLengthCm, setBoxtalLengthCm] = useState('22');
  const [boxtalWidthCm, setBoxtalWidthCm] = useState('16');
  const [boxtalHeightCm, setBoxtalHeightCm] = useState('10');
  const [boxtalLabelType, setBoxtalLabelType] = useState<'PDF_A4' | 'PDF_10x15'>('PDF_A4');
  const [boxtalBusy, setBoxtalBusy] = useState(false);

  const boxtalStatusQuery = useQuery({
    queryKey: ['admin-boxtal-status'],
    queryFn: () => apiClient.get<BoxtalStatus>('/api/admin/boxtal/status'),
    staleTime: 60_000,
  });

  const ordersQuery = useQuery({
    queryKey: ['admin-orders', statusFilter, q, page, includeUnpaid],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (includeUnpaid) params.set('includeUnpaid', 'true');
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

      const networkToOffer: Record<string, string> = {
        MONR: 'MONR-CpourToi',
        MONR_NETWORK: 'MONR-CpourToi',
        POFR: 'POFR-ColissimoPointRetrait',
        COLI_NETWORK: 'POFR-ColissimoPointRetrait',
        POFR_NETWORK: 'POFR-ColissimoPointRetrait',
        CHRP: 'CHRP-Chrono2ShopDirect',
        CHRP_NETWORK: 'CHRP-Chrono2ShopDirect',
        SOGP: 'SOGP-RelaisColis',
        SOGP_NETWORK: 'SOGP-RelaisColis',
      };
      if (detail.boxtalOfferCode) {
        setBoxtalOfferCode(detail.boxtalOfferCode);
      } else if (detail.shippingMethodCode === 'RELAY') {
        const net = detail.relayPoint?.network || '';
        setBoxtalOfferCode(networkToOffer[net] || 'MONR-CpourToi');
      } else {
        setBoxtalOfferCode('POFR-ColissimoAccess');
      }

      const qty = detail.items.reduce((acc, it) => acc + it.quantity, 0);
      setBoxtalWeightKg(Math.max(0.3, 0.15 + qty * 0.28).toFixed(2));
    } catch {
      // handled by query
    }
  };

  const handleCreateBoxtalShipment = async () => {
    if (!selectedOrderNumber) return;
    setBoxtalBusy(true);
    try {
      const updated = await apiClient.post<OrderDetail>(
        `/api/admin/orders/${encodeURIComponent(selectedOrderNumber)}/boxtal/shipment`,
        {
          shippingOfferCode: boxtalOfferCode.trim(),
          weightKg: Number(boxtalWeightKg) || 0.5,
          lengthCm: Number(boxtalLengthCm) || 22,
          widthCm: Number(boxtalWidthCm) || 16,
          heightCm: Number(boxtalHeightCm) || 10,
          labelType: boxtalLabelType,
        },
      );
      toast.success(`Expédition Boxtal créée (${updated.boxtalOrderId}).`);
      setNextStatus(updated.status);
      setTrackingNumber(updated.trackingNumber || '');
      await queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      await queryClient.invalidateQueries({
        queryKey: ['admin-order-detail', selectedOrderNumber],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la création Boxtal.');
    } finally {
      setBoxtalBusy(false);
    }
  };

  const handleSyncBoxtal = async () => {
    if (!selectedOrderNumber) return;
    setBoxtalBusy(true);
    try {
      const updated = await apiClient.post<OrderDetail>(
        `/api/admin/orders/${encodeURIComponent(selectedOrderNumber)}/boxtal/sync`,
      );
      toast.success('Suivi Boxtal actualisé.');
      setNextStatus(updated.status);
      setTrackingNumber(updated.trackingNumber || '');
      await queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      await queryClient.invalidateQueries({
        queryKey: ['admin-order-detail', selectedOrderNumber],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la synchronisation Boxtal.');
    } finally {
      setBoxtalBusy(false);
    }
  };

  const handleOpenBoxtalLabel = async () => {
    if (!selectedOrderNumber) return;
    setBoxtalBusy(true);
    try {
      const res = await apiClient.get<{ labelUrl?: string | null }>(
        `/api/admin/orders/${encodeURIComponent(selectedOrderNumber)}/boxtal/label`,
      );
      if (res.labelUrl) {
        window.open(res.labelUrl, '_blank', 'noopener,noreferrer');
      } else {
        toast.info("L'étiquette PDF est en cours de génération par Boxtal. Réessayez dans quelques secondes.");
      }
      await queryClient.invalidateQueries({
        queryKey: ['admin-order-detail', selectedOrderNumber],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Impossible de récupérer l'étiquette.");
    } finally {
      setBoxtalBusy(false);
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

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher n° ou e-mail..."
                className="w-full rounded-xl border border-border bg-offwhite py-2 pl-9 pr-3 text-sm text-brown sm:w-56"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-border bg-offwhite px-3 py-2 text-sm text-brown sm:w-auto"
            >
              <option value="">Tous les statuts</option>
              {ALL_STATUSES.filter(
                (st) => includeUnpaid || st !== 'PENDING_PAYMENT',
              ).map((st) => (
                <option key={st} value={st}>
                  {ORDER_STATUS_LABELS[st]}
                </option>
              ))}
            </select>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-brown">
              <input
                type="checkbox"
                checked={includeUnpaid}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIncludeUnpaid(checked);
                  if (!checked && statusFilter === 'PENDING_PAYMENT') {
                    setStatusFilter('');
                  }
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-border accent-green"
              />
              <span>Afficher paiements non finalisés</span>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border/80 bg-offwhite shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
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

                {detail.relayPoint && (
                  <div className="rounded-xl border border-border/80 bg-beige/40 p-3.5 text-xs text-brown">
                    <p className="font-semibold">
                      Point relais sélectionné
                      {detail.relayPoint.carrierLabel ? ` (${detail.relayPoint.carrierLabel})` : ''}
                    </p>
                    <p className="mt-1 font-medium">
                      {detail.relayPoint.name}
                      {detail.relayPoint.code ? ` — Code : ${detail.relayPoint.code}` : ''}
                    </p>
                    <p className="text-cocoa">
                      {detail.relayPoint.address}, {detail.relayPoint.postalCode}{' '}
                      {detail.relayPoint.city}
                    </p>
                  </div>
                )}

                {/* Encart Expédition Boxtal */}
                <div className="space-y-3 rounded-xl border border-sage/60 bg-green-pale/45 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-green-dark" strokeWidth={1.5} />
                      <h3 className="font-serif text-base font-semibold text-brown">
                        Expédition Boxtal
                      </h3>
                    </div>
                    {boxtalStatusQuery.data && (
                      <span className="rounded-full border border-border bg-offwhite px-2.5 py-0.5 text-[11px] font-medium text-brown">
                        {boxtalStatusQuery.data.configured
                          ? boxtalStatusQuery.data.env === 'prod'
                            ? 'Boxtal Production'
                            : 'Boxtal Test'
                          : 'Non configuré'}
                      </span>
                    )}
                  </div>

                  {detail.boxtalOrderId ? (
                    <div className="space-y-2.5">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div>
                          <span className="text-cocoa">Référence Boxtal :</span>{' '}
                          <strong className="text-brown">{detail.boxtalOrderId}</strong>
                        </div>
                        <div>
                          <span className="text-cocoa">Offre :</span>{' '}
                          <strong className="text-brown">{detail.boxtalOfferCode || '—'}</strong>
                        </div>
                        <div>
                          <span className="text-cocoa">Statut suivi :</span>{' '}
                          <strong className="text-brown">
                            {detail.boxtalTrackingStatus || 'ANNOUNCED'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-cocoa">N° de suivi :</span>{' '}
                          {detail.boxtalTrackingUrl && detail.trackingNumber ? (
                            <a
                              href={detail.boxtalTrackingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-green-dark underline"
                            >
                              <span>{detail.trackingNumber}</span>
                              <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                            </a>
                          ) : (
                            <strong className="text-brown">
                              {detail.trackingNumber || 'En attente'}
                            </strong>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleOpenBoxtalLabel}
                          disabled={boxtalBusy}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-green px-3.5 py-2 text-xs font-medium text-white hover:bg-green-dark disabled:opacity-60"
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Télécharger l&apos;étiquette PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSyncBoxtal}
                          disabled={boxtalBusy}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-offwhite px-3.5 py-2 text-xs font-medium text-brown hover:bg-beige disabled:opacity-60"
                        >
                          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>Actualiser le suivi</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {boxtalStatusQuery.data &&
                        (!boxtalStatusQuery.data.configured ||
                          !boxtalStatusQuery.data.senderConfigured) && (
                          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                            {!boxtalStatusQuery.data.configured
                              ? 'Renseignez vos clés Boxtal sur le serveur (`saniya-boxtal prod`) pour générer des étiquettes.'
                              : `Adresse expéditeur incomplète sur le serveur (${boxtalStatusQuery.data.missingSenderVars.join(', ')}).`}
                          </p>
                        )}

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-brown">
                            Offre transporteur Boxtal
                          </label>
                          <select
                            value={boxtalOfferCode}
                            onChange={(e) => setBoxtalOfferCode(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-border bg-offwhite px-3 py-1.5 text-xs text-brown"
                          >
                            {(boxtalStatusQuery.data?.offers ?? []).map((off) => (
                              <option key={off.code} value={off.code}>
                                {off.label} ({off.code})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-brown">
                            Poids colis (kg)
                          </label>
                          <input
                            type="number"
                            step="0.05"
                            min="0.1"
                            value={boxtalWeightKg}
                            onChange={(e) => setBoxtalWeightKg(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-border bg-offwhite px-3 py-1.5 text-xs text-brown"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-brown">
                            Format étiquette
                          </label>
                          <select
                            value={boxtalLabelType}
                            onChange={(e) =>
                              setBoxtalLabelType(e.target.value as 'PDF_A4' | 'PDF_10x15')
                            }
                            className="mt-1 w-full rounded-lg border border-border bg-offwhite px-3 py-1.5 text-xs text-brown"
                          >
                            <option value="PDF_A4">PDF A4</option>
                            <option value="PDF_10x15">PDF Thermique 10×15</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-brown">
                              Long. (cm)
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={boxtalLengthCm}
                              onChange={(e) => setBoxtalLengthCm(e.target.value)}
                              className="mt-1 w-full rounded-lg border border-border bg-offwhite px-2.5 py-1.5 text-xs text-brown"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-brown">
                              Larg. (cm)
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={boxtalWidthCm}
                              onChange={(e) => setBoxtalWidthCm(e.target.value)}
                              className="mt-1 w-full rounded-lg border border-border bg-offwhite px-2.5 py-1.5 text-xs text-brown"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-brown">
                              Haut. (cm)
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={boxtalHeightCm}
                              onChange={(e) => setBoxtalHeightCm(e.target.value)}
                              className="mt-1 w-full rounded-lg border border-border bg-offwhite px-2.5 py-1.5 text-xs text-brown"
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleCreateBoxtalShipment}
                        disabled={
                          boxtalBusy ||
                          !boxtalStatusQuery.data?.configured ||
                          !boxtalStatusQuery.data?.senderConfigured
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brown px-4 py-2 text-xs font-medium text-white hover:bg-brown-dark disabled:opacity-50"
                      >
                        <Package className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>
                          {boxtalBusy ? 'Création en cours...' : "Créer l'expédition Boxtal"}
                        </span>
                      </button>
                    </div>
                  )}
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
