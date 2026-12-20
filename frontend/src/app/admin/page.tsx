'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bell,
  Euro,
  MessageSquare,
  Package,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { formatDate, formatPrice } from '@/lib/format';
import type { AdminStats } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function AdminDashboardPage() {
  const statsQuery = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => apiClient.get<AdminStats>('/api/admin/stats'),
  });

  const stats = statsQuery.data;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-brown">Tableau de bord</h1>
          <p className="text-sm text-cocoa">
            Vue d’ensemble de l’activité Saniya Beauty.
          </p>
        </div>

        {statsQuery.isLoading ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-8 text-sm text-cocoa">
            Chargement des statistiques...
          </div>
        ) : !stats ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-8 text-sm text-red-700">
            Impossible de charger les statistiques.
          </div>
        ) : (
          <>
            {/* KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <div className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm">
                <div className="flex items-center justify-between text-cocoa">
                  <span className="text-xs font-semibold uppercase">Chiffre d’affaires</span>
                  <Euro className="h-4 w-4 text-green" strokeWidth={1.5} />
                </div>
                <p className="mt-2 text-2xl font-semibold text-brown">
                  {formatPrice(stats.revenueCents)}
                </p>
              </div>

              <div className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm">
                <div className="flex items-center justify-between text-cocoa">
                  <span className="text-xs font-semibold uppercase">Commandes</span>
                  <Package className="h-4 w-4 text-green" strokeWidth={1.5} />
                </div>
                <p className="mt-2 text-2xl font-semibold text-brown">{stats.ordersCount}</p>
              </div>

              <div className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm">
                <div className="flex items-center justify-between text-cocoa">
                  <span className="text-xs font-semibold uppercase">Panier moyen</span>
                  <ShoppingBag className="h-4 w-4 text-green" strokeWidth={1.5} />
                </div>
                <p className="mt-2 text-2xl font-semibold text-brown">
                  {formatPrice(stats.averageOrderCents)}
                </p>
              </div>

              <div className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm">
                <div className="flex items-center justify-between text-cocoa">
                  <span className="text-xs font-semibold uppercase">Clients</span>
                  <Users className="h-4 w-4 text-green" strokeWidth={1.5} />
                </div>
                <p className="mt-2 text-2xl font-semibold text-brown">{stats.customersCount}</p>
              </div>

              <div className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm">
                <div className="flex items-center justify-between text-cocoa">
                  <span className="text-xs font-semibold uppercase">Messages en attente</span>
                  <MessageSquare className="h-4 w-4 text-green" strokeWidth={1.5} />
                </div>
                <p className="mt-2 text-2xl font-semibold text-brown">
                  {stats.pendingMessagesCount}
                </p>
              </div>

              <Link
                href="/admin/demandes-stock"
                className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm transition hover:border-green/50 hover:bg-cream/40"
              >
                <div className="flex items-center justify-between text-cocoa">
                  <span className="text-xs font-semibold uppercase">Demandes retour</span>
                  <Bell className="h-4 w-4 text-green" strokeWidth={1.5} />
                </div>
                <p className="mt-2 text-2xl font-semibold text-brown">
                  {stats.pendingRestockRequestsCount ?? 0}
                </p>
              </Link>
            </div>

            {/* Low stock alert */}
            {stats.lowStockProducts?.length > 0 && (
              <div className="rounded-2xl border border-caramel/50 bg-yellow-range/70 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-brown">
                    <AlertTriangle className="h-5 w-5 text-cocoa" strokeWidth={1.5} />
                    <span>Alerte stock faible ({stats.lowStockProducts.length})</span>
                  </div>
                  <Link
                    href="/admin/demandes-stock"
                    className="text-xs font-semibold text-brown underline-offset-2 hover:underline"
                  >
                    Gérer les alertes →
                  </Link>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {stats.lowStockProducts.map((p) => (
                    <Link
                      key={p.id}
                      href="/admin/produits"
                      className="rounded-lg border border-border bg-offwhite px-3.5 py-1 text-xs font-medium text-brown hover:bg-cream"
                    >
                      {p.name} — <strong>{p.stock} restant(s)</strong> (seuil{' '}
                      {p.lowStockThreshold ?? stats.defaultLowStockThreshold ?? 5})
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Recent Orders */}
              <section className="rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm lg:col-span-7">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold text-brown">
                    Commandes récentes
                  </h2>
                  <Link
                    href="/admin/commandes"
                    className="text-xs font-semibold text-green hover:underline"
                  >
                    Tout voir →
                  </Link>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-border text-cocoa">
                      <tr>
                        <th className="py-2">Numéro</th>
                        <th className="py-2">Date</th>
                        <th className="py-2">Statut</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {(stats.recentOrders ?? []).map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 font-semibold text-brown">{o.number}</td>
                          <td className="py-3 text-cocoa">{formatDate(o.createdAt)}</td>
                          <td className="py-3">
                            <StatusBadge status={o.status} />
                          </td>
                          <td className="py-3 text-right font-semibold text-brown">
                            {formatPrice(o.totalCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Top Products */}
              <section className="rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold text-brown">
                    Meilleures ventes
                  </h2>
                  <Link
                    href="/admin/produits"
                    className="text-xs font-semibold text-green hover:underline"
                  >
                    Gérer →
                  </Link>
                </div>
                <div className="mt-4 space-y-3">
                  {(stats.topProducts ?? []).map((tp, idx) => (
                    <div
                      key={tp.productId || idx}
                      className="flex items-center justify-between gap-3 rounded-xl bg-cream/60 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-brown">{tp.name}</p>
                        <p className="text-xs text-cocoa">
                          {tp.salesCount} ventes · Stock : {tp.stock}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold text-green-dark">
                        {formatPrice(tp.revenueCents)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
