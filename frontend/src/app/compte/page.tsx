'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Gift,
  Heart,
  Mail,
  MapPin,
  Pencil,
  Phone,
  User as UserIcon,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { COUNTRIES, formatDate } from '@/lib/format';
import { useStore } from '@/components/providers/StoreContext';
import type { Address, OrderSummary } from '@/lib/types';
import { AccountShell } from '@/components/account/AccountShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ProductCard } from '@/components/ui/ProductCard';

export default function CompteDashboardPage() {
  const { user, favorites } = useStore();

  const ordersQuery = useQuery({
    queryKey: ['me-orders'],
    queryFn: () => apiClient.get<OrderSummary[]>('/api/me/orders'),
    enabled: Boolean(user),
  });

  const addressesQuery = useQuery({
    queryKey: ['me-addresses'],
    queryFn: () => apiClient.get<Address[]>('/api/me/addresses'),
    enabled: Boolean(user),
  });

  const recentOrders = (ordersQuery.data ?? []).slice(0, 3);
  const addresses = addressesQuery.data ?? [];
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;

  return (
    <AccountShell>
      <div className="space-y-6">
        {/* Greeting Banner */}
        <div className="flex items-center gap-4 rounded-2xl border border-border/80 bg-beige/55 px-6 py-5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-sage/50 bg-green-pale text-green-dark">
            <UserIcon className="h-7 w-7" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold text-brown">
              Bonjour {user?.firstName} !
            </h2>
            <p className="text-sm text-cocoa">
              Contente de vous revoir sur Saniya Beauty.
            </p>
          </div>
        </div>

        {/* Mes dernières commandes */}
        <section className="rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-xl font-semibold text-brown">
              Mes dernières commandes
            </h3>
            <Link
              href="/compte/commandes"
              className="text-xs font-semibold text-brown underline hover:text-green sm:text-sm"
            >
              Voir toutes mes commandes →
            </Link>
          </div>

          {ordersQuery.isLoading ? (
            <p className="mt-4 text-sm text-cocoa">Chargement...</p>
          ) : recentOrders.length === 0 ? (
            <div className="mt-4 rounded-xl bg-cream/60 p-5 text-center text-sm text-cocoa">
              Vous n’avez pas encore passé de commande.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {recentOrders.map((order) => (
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
                          className="h-12 w-12 rounded-lg border border-border bg-offwhite object-contain p-0.5"
                        />
                      ))}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-brown">
                        Commande n° {order.number}
                      </p>
                      <p className="text-xs text-cocoa">
                        Passée le {formatDate(order.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.status} />
                    <Link
                      href={`/compte/commandes/${order.number}`}
                      className="rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown transition hover:bg-beige"
                    >
                      Voir le détail
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Infos & Adresses */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="flex flex-col justify-between rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
            <div>
              <div className="flex items-center gap-2.5">
                <UserIcon className="h-5 w-5 text-green" strokeWidth={1.5} />
                <h3 className="font-serif text-xl font-semibold text-brown">
                  Mes informations
                </h3>
              </div>
              <div className="mt-4 space-y-2 text-sm text-brown">
                <p className="font-semibold text-brown">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="flex items-center gap-2 text-cocoa">
                  <Mail className="h-4 w-4 text-cocoa/70" strokeWidth={1.5} />
                  <span>{user?.email}</span>
                </p>
                {user?.phone && (
                  <p className="flex items-center gap-2 text-cocoa">
                    <Phone className="h-4 w-4 text-cocoa/70" strokeWidth={1.5} />
                    <span>{user.phone}</span>
                  </p>
                )}
              </div>
            </div>

            <Link
              href="/compte/informations"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-offwhite px-4 py-2 text-xs font-medium text-brown transition hover:bg-beige sm:text-sm"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Modifier mes informations</span>
            </Link>
          </section>

          <section className="flex flex-col justify-between rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
            <div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-5 w-5 text-green" strokeWidth={1.5} />
                <h3 className="font-serif text-xl font-semibold text-brown">Mes adresses</h3>
              </div>

              {defaultAddress ? (
                <div className="mt-4 text-sm leading-relaxed text-brown">
                  <p className="font-semibold text-brown">
                    Adresse de livraison{' '}
                    {defaultAddress.isDefault && (
                      <span className="font-normal text-cocoa">(par défaut)</span>
                    )}
                  </p>
                  <p className="mt-1">
                    {defaultAddress.firstName} {defaultAddress.lastName}
                  </p>
                  <p>{defaultAddress.line1}</p>
                  <p>
                    {defaultAddress.postalCode} {defaultAddress.city},{' '}
                    {COUNTRIES.find((c) => c.code === defaultAddress.country)?.label ||
                      defaultAddress.country}
                  </p>
                </div>
              ) : (
                <p className="mt-4 text-sm text-cocoa">
                  Aucune adresse enregistrée pour le moment.
                </p>
              )}
            </div>

            <Link
              href="/compte/adresses"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-offwhite px-4 py-2 text-xs font-medium text-brown transition hover:bg-beige sm:text-sm"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Gérer mes adresses</span>
            </Link>
          </section>
        </div>

        {/* Favoris + Avantages */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_216px] xl:grid-cols-12 xl:gap-6">
          <section className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm sm:p-6 xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Heart className="h-5 w-5 text-brown" strokeWidth={1.5} />
                <h3 className="font-serif text-xl font-semibold text-brown">
                  Mes favoris ({favorites.length})
                </h3>
              </div>
              <Link
                href="/compte/favoris"
                className="text-xs font-semibold text-brown underline hover:text-green sm:text-sm"
              >
                Voir tous mes favoris →
              </Link>
            </div>

            {favorites.length === 0 ? (
              <p className="mt-4 text-sm text-cocoa">
                Vous n’avez pas encore de produits en favoris.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {favorites.slice(0, 3).map((product) => (
                  <ProductCard key={product.id} product={product} compact />
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-sage/50 bg-green-pale p-5 shadow-sm xl:col-span-4 xl:p-6">
            <div className="flex items-start gap-3">
              <Gift className="mt-0.5 h-6 w-6 shrink-0 text-green-dark" strokeWidth={1.5} />
              <h3 className="font-serif text-xl font-semibold leading-snug text-brown">
                Mes avantages Saniya Beauty
              </h3>
            </div>
            <ul className="mt-5 space-y-3.5 text-sm text-brown">
              {[
                'Offres exclusives membres',
                'Suivi simplifié de vos commandes',
                'Enregistrement de vos favoris',
                'Conseils beauté personnalisés',
              ].map((adv) => (
                <li key={adv} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-dark" strokeWidth={1.5} />
                  <span>{adv}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </AccountShell>
  );
}
