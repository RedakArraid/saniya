'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  Mail,
  MapPin,
  Package,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import {
  COUNTRIES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatPrice,
} from '@/lib/format';
import type { OrderDetail, PaginatedResponse, ProductCard } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { ProductCarousel } from '@/components/ui/ProductCarousel';

export default function ConfirmationCommandePage() {
  const params = useParams<{ numero: string }>();
  const searchParams = useSearchParams();
  const numero = params.numero;

  const [token, setToken] = useState<string>(() => searchParams.get('token') || '');

  useEffect(() => {
    if (!token && typeof window !== 'undefined') {
      const saved = window.sessionStorage.getItem(`sb_order_token_${numero}`);
      if (saved) setToken(saved);
    }
  }, [numero, token]);

  const queryClient = useQueryClient();
  const verifyAttemptedRef = useRef(false);

  const orderQuery = useQuery({
    queryKey: ['order-confirmation', numero, token],
    queryFn: () =>
      apiClient.get<OrderDetail>(
        `/api/orders/${encodeURIComponent(numero)}${token ? `?token=${encodeURIComponent(token)}` : ''}`,
      ),
    retry: false,
  });

  useEffect(() => {
    const ord = orderQuery.data;
    const hasPaymentIntentParam = Boolean(searchParams.get('payment_intent'));
    if (
      !verifyAttemptedRef.current &&
      ord &&
      ord.paymentStatus === 'PENDING' &&
      (ord.paymentMethod === 'CARD' ||
        ord.paymentMethod === 'PAYPAL' ||
        hasPaymentIntentParam) &&
      (hasPaymentIntentParam || Boolean(token))
    ) {
      verifyAttemptedRef.current = true;
      apiClient
        .post<{ status: string }>('/api/payments/stripe/verify', {
          orderNumber: numero,
          guestAccessToken: token || undefined,
        })
        .then(async (res) => {
          if (res.status === 'PAID') {
            await queryClient.invalidateQueries({ queryKey: ['cart'] });
            await orderQuery.refetch();
          }
        })
        .catch(() => {});
    }
  }, [orderQuery.data, numero, token, searchParams, queryClient, orderQuery]);

  const relatedQuery = useQuery({
    queryKey: ['confirmation-suggestions'],
    queryFn: () =>
      apiClient.get<PaginatedResponse<ProductCard>>('/api/products?limit=8&sort=popularity'),
  });

  const order = orderQuery.data;
  const isPaymentFailed =
    searchParams.get('redirect_status') === 'failed' ||
    order?.paymentStatus === 'FAILED';
  const countryLabel =
    COUNTRIES.find((c) => c.code === order?.shippingAddress?.country)?.label ||
    order?.shippingAddress?.country ||
    'France';

  const invoiceHref = `/api/orders/${encodeURIComponent(numero)}/invoice${
    token ? `?token=${encodeURIComponent(token)}` : ''
  }`;

  return (
    <SiteShell>
      {/* Hero Banner */}
      <section className="border-b border-border bg-beige/45 px-4 py-10 text-center sm:px-6">
        <div className="mx-auto max-w-2xl">
          {isPaymentFailed ? (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-white shadow-sm">
                <AlertTriangle className="h-7 w-7" strokeWidth={1.5} />
              </div>
              <h1 className="mt-4 font-serif text-3xl font-semibold text-brown sm:text-4xl">
                Paiement non finalisé
              </h1>
              <p className="mt-2 text-sm font-normal text-cocoa">
                Votre règlement n&apos;a pas pu être validé ou a été annulé. Aucun montant n&apos;a
                été débité.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link
                  href="/commande"
                  className="inline-flex rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
                >
                  Réessayer le paiement
                </Link>
                <Link
                  href="/panier"
                  className="inline-flex rounded-lg border border-border bg-offwhite px-5 py-2.5 text-sm font-medium text-brown hover:bg-beige"
                >
                  Retour au panier
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green text-white shadow-sm">
                <Check className="h-7 w-7" strokeWidth={1.5} />
              </div>
              <h1 className="mt-4 font-serif text-3xl font-semibold text-brown sm:text-4xl">
                Commande confirmée !
              </h1>
              <p className="mt-1.5 text-lg font-medium text-brown">
                Merci pour votre confiance !
              </p>
              <p className="mt-2 text-sm font-normal text-cocoa">
                Votre commande a été bien enregistrée et sera préparée avec soin par notre équipe.
              </p>

              <div className="mx-auto mt-5 flex max-w-lg items-center gap-3 rounded-2xl border border-sage/50 bg-green-pale px-5 py-3 text-left text-xs text-brown sm:text-sm">
                <Mail className="h-5 w-5 shrink-0 text-green-dark" strokeWidth={1.5} />
                <span>
                  Un e-mail de confirmation vient de vous être envoyé avec tous les détails de votre
                  commande.
                </span>
              </div>
            </>
          )}

          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-offwhite px-5 py-2 text-sm text-brown shadow-sm">
            <ShoppingBag className="h-4 w-4 text-brown/75" strokeWidth={1.5} />
            <span>
              Numéro de commande : <strong>{numero}</strong>
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6">
        {orderQuery.isLoading ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-10 text-center text-sm text-cocoa">
            Chargement des détails de votre commande...
          </div>
        ) : !order ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-10 text-center">
            <p className="text-sm text-cocoa">
              Impossible de charger les détails complets de cette commande. Vous pouvez la
              consulter via la page de suivi.
            </p>
            <Link
              href={`/suivi-commande?numero=${encodeURIComponent(numero)}`}
              className="mt-4 inline-flex rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
            >
              Suivre ma commande →
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Détails */}
            <div className="rounded-2xl border border-border/80 bg-beige/45 p-6 shadow-sm lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="h-5 w-5 text-green" strokeWidth={1.5} />
                  <h2 className="font-serif text-xl font-semibold text-brown">
                    Détails de la commande
                  </h2>
                </div>
                <a
                  href={invoiceHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-offwhite px-3.5 py-1.5 text-xs font-medium text-brown hover:bg-beige"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Facture (PDF)</span>
                </a>
              </div>

              <div className="mt-4 divide-y divide-border/60">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 py-3">
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      className="h-14 w-14 rounded-lg border border-border/60 bg-[#FBEBEC] object-contain p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-brown">
                        {item.productName}
                      </p>
                      <p className="text-xs text-cocoa">{item.volumeMl} ml</p>
                    </div>
                    <span className="text-xs text-cocoa">x{item.quantity}</span>
                    <span className="text-sm font-semibold text-brown">
                      {formatPrice(item.unitPriceCents * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2 border-t border-border/70 pt-4 text-sm">
                <div className="flex justify-between">
                  <span>Sous-total</span>
                  <span className="font-semibold text-brown">
                    {formatPrice(order.subtotalCents)}
                  </span>
                </div>
                {order.discountCents > 0 && (
                  <div className="flex justify-between text-green-dark">
                    <span>Remise</span>
                    <span className="font-semibold">-{formatPrice(order.discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Livraison</span>
                  <span className="font-semibold text-brown">
                    {order.shippingCents === 0 ? 'Offerte' : formatPrice(order.shippingCents)}
                  </span>
                </div>
                {order.codFeeCents > 0 && (
                  <div className="flex justify-between">
                    <span>Frais paiement à la livraison</span>
                    <span className="font-semibold text-brown">
                      {formatPrice(order.codFeeCents)}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-sage/50 bg-green-pale px-4 py-3">
                <span className="font-serif text-lg font-semibold text-brown">Total payé</span>
                <span className="text-xl font-semibold text-brown">
                  {formatPrice(order.totalCents)}
                </span>
              </div>
            </div>

            {/* Right: Delivery + Payment */}
            <div className="space-y-6 lg:col-span-6">
              <div className="rounded-2xl border border-border/80 bg-beige/45 p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-5 w-5 text-green" strokeWidth={1.5} />
                  <h2 className="font-serif text-xl font-semibold text-brown">
                    Informations de livraison
                  </h2>
                </div>

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brown/70" strokeWidth={1.5} />
                    <div className="text-sm leading-relaxed text-brown">
                      <p className="font-semibold text-brown">Adresse de livraison</p>
                      <p>
                        {order.shippingAddress.firstName} {order.shippingAddress.lastName}
                      </p>
                      <p>{order.shippingAddress.line1}</p>
                      {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                      <p>
                        {order.shippingAddress.postalCode} {order.shippingAddress.city}
                      </p>
                      <p>{countryLabel}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Truck className="mt-0.5 h-4 w-4 shrink-0 text-brown/70" strokeWidth={1.5} />
                    <div className="text-sm leading-relaxed text-brown">
                      <p className="font-semibold text-brown">Mode de livraison</p>
                      <p>
                        {order.shippingMethodName ||
                          (order.shippingMethodCode === 'RELAY'
                            ? 'Point relais (2 à 4 jours ouvrés)'
                            : 'Livraison à domicile (2 à 5 jours ouvrés)')}
                      </p>
                      {order.relayPoint && (
                        <p className="mt-1 text-xs text-cocoa">
                          {order.relayPoint.name} — {order.relayPoint.address}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border/80 bg-beige/45 p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="h-5 w-5 text-green" strokeWidth={1.5} />
                  <h2 className="font-serif text-xl font-semibold text-brown">Paiement</h2>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-brown">
                    {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sage/50 bg-green-pale px-3.5 py-1 text-xs font-medium text-green-dark">
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Et après ? */}
        <section className="pt-2 text-center">
          <SectionTitle className="mb-8">Et après ?</SectionTitle>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            {[
              {
                num: 1,
                icon: <Package className="h-6 w-6 text-brown/85" strokeWidth={1.5} />,
                text: 'Préparation de votre commande (sous 24 h)',
              },
              {
                num: 2,
                icon: <Truck className="h-6 w-6 text-brown/85" strokeWidth={1.5} />,
                text: 'Expédition de votre colis',
              },
              {
                num: 3,
                icon: <Mail className="h-6 w-6 text-brown/85" strokeWidth={1.5} />,
                text: 'Suivi de livraison (par e-mail)',
              },
              {
                num: 4,
                icon: <CheckCircle2 className="h-6 w-6 text-brown/85" strokeWidth={1.5} />,
                text: 'Réception et profitez de vos soins !',
              },
            ].map((step) => (
              <div key={step.num} className="flex flex-col items-center">
                <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-beige/80">
                  <span className="absolute -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-green text-xs font-bold text-white">
                    {step.num}
                  </span>
                  {step.icon}
                </div>
                <p className="mt-3 max-w-[160px] text-xs font-medium text-brown sm:text-sm">
                  {step.text}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-7">
            <Link
              href={`/suivi-commande?numero=${encodeURIComponent(numero)}`}
              className="inline-flex items-center gap-2 rounded-lg bg-green px-7 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark"
            >
              <span>Suivre ma commande →</span>
            </Link>
          </div>
        </section>

        {(relatedQuery.data?.items?.length ?? 0) > 0 && (
          <section className="pt-2">
            <SectionTitle className="mb-8">Vous aimerez aussi</SectionTitle>
            <ProductCarousel products={relatedQuery.data!.items} />
          </section>
        )}
      </div>
    </SiteShell>
  );
}
