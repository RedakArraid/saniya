'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Mail,
  Settings,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { AdminRestockOverview, AdminRestockProductSummary } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

type FilterKey = 'pending' | 'notified' | 'all';

export default function AdminDemandesStockPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterKey>('pending');
  const [notifyingId, setNotifyingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['admin-restock-requests'],
    queryFn: () => apiClient.get<AdminRestockOverview>('/api/admin/restock-requests'),
  });

  const data = overviewQuery.data;

  const filteredRequests = useMemo(() => {
    const list = data?.requests ?? [];
    if (filter === 'pending') return list.filter((r) => !r.notifiedAt);
    if (filter === 'notified') return list.filter((r) => Boolean(r.notifiedAt));
    return list;
  }, [data?.requests, filter]);

  const counts = useMemo(() => {
    const list = data?.requests ?? [];
    const pending = list.filter((r) => !r.notifiedAt).length;
    const notified = list.filter((r) => Boolean(r.notifiedAt)).length;
    return { pending, notified, all: list.length };
  }, [data?.requests]);

  const handleNotify = async (product: AdminRestockProductSummary) => {
    if (
      !window.confirm(
        `Envoyer un e-mail de disponibilité aux ${product.pendingCount} client(s) en attente pour « ${product.name} » ?`,
      )
    ) {
      return;
    }
    setNotifyingId(product.id);
    try {
      const res = await apiClient.post<{ ok: boolean; notifiedCount: number }>(
        `/api/admin/products/${product.id}/notify-restock`,
      );
      toast.success(`${res.notifiedCount} client(s) prévenu(s) par e-mail.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-restock-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'envoi.");
    } finally {
      setNotifyingId(null);
    }
  };

  const handleDelete = async (id: string, email: string) => {
    if (!window.confirm(`Supprimer la demande de ${email} ?`)) return;
    setDeletingId(id);
    try {
      await apiClient.delete(`/api/admin/restock-requests/${id}`);
      toast.success('Demande supprimée.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-restock-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">
              Alertes stock & demandes de retour
            </h1>
            <p className="text-sm text-cocoa">
              Suivez les produits sous leur seuil d’alerte, les sorties « Bientôt disponible » et les inscriptions clients.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/reglages"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-offwhite px-4 py-2 text-xs font-medium text-brown hover:bg-beige"
            >
              <Settings className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Seuils d’alerte</span>
            </Link>
            <Link
              href="/admin/produits"
              className="inline-flex items-center gap-1.5 rounded-lg bg-green px-4 py-2 text-xs font-medium text-white hover:bg-green-dark"
            >
              <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Gérer les produits</span>
            </Link>
          </div>
        </div>

        {overviewQuery.isLoading ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-8 text-sm text-cocoa">
            Chargement des alertes et demandes...
          </div>
        ) : !data ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-8 text-sm text-red-700">
            Impossible de charger les données.
          </div>
        ) : (
          <>
            {/* Section 1: Products under threshold */}
            <section className="rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-brown">
                  <AlertTriangle className="h-5 w-5 text-cocoa" strokeWidth={1.5} />
                  <span>
                    Produits sous le seuil d’alerte ({data.lowStockProducts.length})
                  </span>
                </h2>
                <span className="text-xs text-cocoa">
                  Seuil par défaut : <strong>{data.defaultLowStockThreshold}</strong>
                </span>
              </div>

              {data.lowStockProducts.length === 0 ? (
                <p className="mt-4 flex items-center gap-2 rounded-xl bg-green-pale/60 px-4 py-3 text-sm text-green-dark">
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Tous vos produits actifs sont au-dessus de leur seuil d’alerte.</span>
                </p>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.lowStockProducts.map((p) => (
                    <Link
                      key={p.id}
                      href="/admin/produits"
                      className="flex items-center gap-3 rounded-xl border border-caramel/40 bg-yellow-range/40 p-3 transition hover:bg-yellow-range/70"
                    >
                      <img
                        src={p.imageUrl || '/images/karite-bowl-banner.png'}
                        alt={p.name}
                        className="h-12 w-12 shrink-0 rounded-lg border border-border bg-offwhite object-contain p-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-brown">{p.name}</p>
                        <p className="text-xs text-cocoa">
                          Stock : <strong className="text-red-800">{p.stock}</strong> / seuil{' '}
                          <strong>{p.lowStockThreshold ?? data.defaultLowStockThreshold}</strong>
                          {p.customLowStockThreshold !== null &&
                          p.customLowStockThreshold !== undefined
                            ? ' (perso)'
                            : ''}
                        </p>
                        {(p.pendingRestockCount ?? 0) > 0 && (
                          <p className="mt-0.5 text-[11px] font-semibold text-brown">
                            {p.pendingRestockCount} demande(s) en attente
                          </p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Section 2: Summary per product (out of stock / coming soon / with requests) */}
            <section className="rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
              <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-brown">
                <Bell className="h-5 w-5 text-green" strokeWidth={1.5} />
                <span>Résumé par produit (ruptures & bientôt disponible)</span>
              </h2>

              {data.productsSummary.length === 0 ? (
                <p className="mt-4 text-sm text-cocoa">
                  Aucun produit en rupture, en « Bientôt disponible » ou avec des demandes clients.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
                      <tr>
                        <th className="px-3 py-2.5">Produit</th>
                        <th className="px-3 py-2.5">Disponibilité</th>
                        <th className="px-3 py-2.5 text-center">En attente</th>
                        <th className="px-3 py-2.5 text-center">Prévenus</th>
                        <th className="px-3 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {data.productsSummary.map((p) => {
                        const canNotify =
                          p.isActive &&
                          !p.isComingSoon &&
                          p.stock > 0 &&
                          p.pendingCount > 0;
                        return (
                          <tr key={p.id} className="hover:bg-cream/30">
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-3">
                                <img
                                  src={p.imageUrl || '/images/karite-bowl-banner.png'}
                                  alt={p.name}
                                  className="h-10 w-10 rounded-lg border border-border object-contain p-0.5"
                                />
                                <div>
                                  <p className="font-semibold text-brown">{p.name}</p>
                                  <p className="text-[11px] text-cocoa">{p.slug}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-xs">
                              {p.isComingSoon ? (
                                <span className="rounded-full border border-caramel/50 bg-beige px-2.5 py-0.5 font-medium text-brown">
                                  Bientôt disponible
                                </span>
                              ) : p.stock <= 0 ? (
                                <span className="rounded-full bg-pink-range px-2.5 py-0.5 font-medium text-red-800">
                                  Rupture (stock 0)
                                </span>
                              ) : (
                                <span className="rounded-full bg-green-pale px-2.5 py-0.5 font-medium text-green-dark">
                                  Disponible (stock {p.stock})
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  p.pendingCount > 0
                                    ? 'bg-yellow-range text-brown'
                                    : 'bg-cream text-cocoa'
                                }`}
                              >
                                {p.pendingCount}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center text-xs text-cocoa">
                              {p.notifiedCount}
                            </td>
                            <td className="px-3 py-3 text-right">
                              {p.pendingCount === 0 ? (
                                <span className="text-xs text-cocoa">—</span>
                              ) : canNotify ? (
                                <button
                                  type="button"
                                  disabled={notifyingId === p.id}
                                  onClick={() => handleNotify(p)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-green px-3.5 py-1.5 text-xs font-medium text-white hover:bg-green-dark disabled:opacity-60"
                                >
                                  <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  <span>
                                    {notifyingId === p.id
                                      ? 'Envoi...'
                                      : `Prévenir les inscrits (${p.pendingCount})`}
                                  </span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-cocoa">
                                  Remettez en stock et décochez « Bientôt disponible » pour prévenir
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Section 3: Detailed requests list */}
            <section className="rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-brown">
                  Demandes clients
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'pending' as FilterKey, label: `En attente (${counts.pending})` },
                    { key: 'notified' as FilterKey, label: `Prévenus (${counts.notified})` },
                    { key: 'all' as FilterKey, label: `Toutes (${counts.all})` },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFilter(tab.key)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        filter === tab.key
                          ? 'bg-brown text-white'
                          : 'border border-border bg-cream text-brown hover:bg-beige'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredRequests.length === 0 ? (
                <p className="mt-4 text-sm text-cocoa">
                  Aucune demande dans cette catégorie.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
                      <tr>
                        <th className="px-3 py-2.5">Produit</th>
                        <th className="px-3 py-2.5">E-mail</th>
                        <th className="px-3 py-2.5">Nom</th>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Statut</th>
                        <th className="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {filteredRequests.map((r) => (
                        <tr key={r.id} className="hover:bg-cream/30">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={r.product.imageUrl || '/images/karite-bowl-banner.png'}
                                alt={r.product.name}
                                className="h-8 w-8 rounded-md border border-border object-contain p-0.5"
                              />
                              <span className="font-medium text-brown">{r.product.name}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-brown">{r.email}</td>
                          <td className="px-3 py-2.5 text-cocoa">{r.customerName || '—'}</td>
                          <td className="px-3 py-2.5 text-xs text-cocoa">
                            {formatDate(r.createdAt)}
                          </td>
                          <td className="px-3 py-2.5 text-xs">
                            {r.notifiedAt ? (
                              <span className="rounded-full bg-green-pale px-2.5 py-0.5 font-medium text-green-dark">
                                Prévenu le {formatDate(r.notifiedAt)}
                              </span>
                            ) : (
                              <span className="rounded-full bg-yellow-range px-2.5 py-0.5 font-medium text-brown">
                                En attente
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={deletingId === r.id}
                              onClick={() => handleDelete(r.id, r.email)}
                              className="rounded-lg border border-border p-1.5 text-red-700 hover:bg-pink-range disabled:opacity-50"
                              title="Supprimer"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
