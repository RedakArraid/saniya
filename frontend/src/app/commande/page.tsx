'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import {
  ArrowLeft,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { COUNTRIES, formatPrice, cn } from '@/lib/format';
import { useStore } from '@/components/providers/StoreContext';
import type {
  Address,
  CreateOrderResponse,
  PaymentMethod,
  Quote,
  RelayPoint,
  ShippingMethod,
} from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { Stepper } from '@/components/ui/Stepper';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';
import { PaymentBadges } from '@/components/ui/AfricaIcon';

function StripePaymentForm({
  orderNumber,
  guestAccessToken,
  totalCents,
}: {
  orderNumber: string;
  guestAccessToken: string;
  totalCents: number;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/commande/confirmation/${orderNumber}?token=${encodeURIComponent(guestAccessToken)}`,
        },
        redirect: 'if_required',
      });
      if (error) {
        toast.error(error.message || 'Le paiement par carte a échoué.');
      } else {
        await apiClient
          .post('/api/payments/stripe/verify', { orderNumber, guestAccessToken })
          .catch(() => {});
        await queryClient.invalidateQueries({ queryKey: ['cart'] });
        router.push(
          `/commande/confirmation/${orderNumber}?token=${encodeURIComponent(guestAccessToken)}`,
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleConfirm} className="space-y-4 rounded-2xl border border-green/40 bg-offwhite p-5">
      <h3 className="font-serif text-lg font-semibold text-brown">
        Finaliser le paiement par carte bancaire
      </h3>
      <PaymentElement />
      <button
        type="submit"
        disabled={!stripe || submitting}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-green px-6 py-3.5 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
      >
        <Lock className="h-4 w-4" strokeWidth={1.5} />
        <span>{submitting ? 'Validation...' : `Payer ${formatPrice(totalCents)}`}</span>
      </button>
    </form>
  );
}

export default function CommandePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, cart, isCartLoading, settings, applyPromo } = useStore();

  // Address fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('FR');
  const [saveAddress, setSaveAddress] = useState(false);

  // Delivery & Payment
  const [shippingMethodCode, setShippingMethodCode] = useState('HOME');
  const [relaySearchCp, setRelaySearchCp] = useState('');
  const [relayNetworkFilter, setRelayNetworkFilter] = useState('');
  const [relayPoints, setRelayPoints] = useState<RelayPoint[]>([]);
  const [selectedRelay, setSelectedRelay] = useState<RelayPoint | null>(null);
  const [loadingRelays, setLoadingRelays] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CARD');

  // Mock CB fields
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  // Promo quick input
  const [promoInput, setPromoInput] = useState('');

  // Stripe clientSecret state (when paymentMode === 'stripe')
  const [stripePending, setStripePending] = useState<{
    orderNumber: string;
    guestAccessToken: string;
    clientSecret: string;
  } | null>(null);
  const [pendingMockOrder, setPendingMockOrder] = useState<{
    orderNumber: string;
    guestAccessToken: string;
    signature: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const addressesQuery = useQuery({
    queryKey: ['me-addresses'],
    queryFn: () => apiClient.get<Address[]>('/api/me/addresses'),
    enabled: Boolean(user),
    retry: false,
  });

  const shippingMethodsQuery = useQuery({
    queryKey: ['shipping-methods'],
    queryFn: () => apiClient.get<ShippingMethod[]>('/api/shipping-methods'),
    staleTime: 60_000,
  });

  // Pre-fill user info & default address once
  useEffect(() => {
    if (!user) return;
    setFirstName((v) => v || user.firstName);
    setLastName((v) => v || user.lastName);
    setEmail((v) => v || user.email);
    setPhone((v) => v || user.phone || '');
  }, [user]);

  useEffect(() => {
    const addrs = addressesQuery.data;
    if (!addrs || addrs.length === 0) return;
    const def = addrs.find((a) => a.isDefault) ?? addrs[0];
    setFirstName((v) => v || def.firstName);
    setLastName((v) => v || def.lastName);
    setLine1((v) => v || def.line1);
    setLine2((v) => v || def.line2 || '');
    setPostalCode((v) => v || def.postalCode);
    setCity((v) => v || def.city);
    setCountry((v) => v || def.country);
    setPhone((v) => v || def.phone);
  }, [addressesQuery.data]);

  const selectSavedAddress = (addr: Address) => {
    setFirstName(addr.firstName);
    setLastName(addr.lastName);
    setLine1(addr.line1);
    setLine2(addr.line2 || '');
    setPostalCode(addr.postalCode);
    setCity(addr.city);
    setCountry(addr.country);
    setPhone(addr.phone);
  };

  // Dynamic Quote
  const quoteQuery = useQuery({
    queryKey: ['checkout-quote', shippingMethodCode, paymentMethod, country, cart?.subtotalCents, cart?.discountCents, cart?.promo?.code],
    queryFn: () =>
      apiClient.post<Quote>('/api/checkout/quote', {
        shippingMethodCode,
        paymentMethod,
        country,
      }),
    enabled: Boolean(cart && cart.items.length > 0),
    retry: false,
  });

  const shippingMethods = shippingMethodsQuery.data ?? [
    { code: 'HOME', name: 'Livraison à domicile', delay: '2 à 5 jours ouvrés', priceCents: 490 },
    { code: 'RELAY', name: 'Point relais', delay: '2 à 4 jours ouvrés', priceCents: 390 },
  ];

  const RELAY_CARRIER_FILTERS = [
    { code: '', label: 'Tous' },
    { code: 'MONR_NETWORK', label: 'Mondial Relay' },
    { code: 'COLI_NETWORK', label: 'Colissimo' },
    { code: 'CHRP_NETWORK', label: 'Chronopost' },
    { code: 'SOGP_NETWORK', label: 'Relais Colis' },
  ];

  const loadRelayPoints = async (cpRaw: string, networkFilter = relayNetworkFilter) => {
    const cp = cpRaw.trim();
    if (!cp) {
      toast.error('Veuillez saisir un code postal.');
      return;
    }
    setLoadingRelays(true);
    try {
      const qs = new URLSearchParams({ postalCode: cp, country });
      if (city.trim()) qs.set('city', city.trim());
      if (networkFilter) qs.set('networks', networkFilter);

      const pts = await apiClient.get<RelayPoint[]>(`/api/relay-points?${qs.toString()}`);
      setRelayPoints(pts);
      if (pts.length > 0) setSelectedRelay(pts[0]);
      else {
        setSelectedRelay(null);
        toast.info('Aucun point relais trouvé pour ce code postal.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la recherche de points relais.');
    } finally {
      setLoadingRelays(false);
    }
  };

  const handleFetchRelays = () => loadRelayPoints(relaySearchCp || postalCode, relayNetworkFilter);

  useEffect(() => {
    if (shippingMethodCode === 'RELAY' && postalCode.length >= 4 && relayPoints.length === 0) {
      setRelaySearchCp(postalCode);
      const qs = new URLSearchParams({ postalCode, country });
      if (city.trim()) qs.set('city', city.trim());
      apiClient
        .get<RelayPoint[]>(`/api/relay-points?${qs.toString()}`)
        .then((pts) => {
          setRelayPoints(pts);
          if (pts.length > 0) setSelectedRelay(pts[0]);
        })
        .catch(() => {});
    }
  }, [shippingMethodCode, postalCode, city, country, relayPoints.length]);

  const stripePromise = useMemo(() => {
    if (settings.paymentMode === 'stripe' && settings.stripePublishableKey) {
      return loadStripe(settings.stripePublishableKey);
    }
    return null;
  }, [settings.paymentMode, settings.stripePublishableKey]);

  const stripeMissingKeys =
    settings.paymentMode === 'stripe' && !settings.stripePublishableKey;
  const [autoSwitchedFromCard, setAutoSwitchedFromCard] = useState(false);

  useEffect(() => {
    if (stripeMissingKeys && !autoSwitchedFromCard && paymentMethod === 'CARD') {
      setPaymentMethod('CASH_ON_DELIVERY');
      setAutoSwitchedFromCard(true);
    }
  }, [stripeMissingKeys, autoSwitchedFromCard, paymentMethod]);

  const showPaypal = settings.paymentMode === 'mock' || settings.paypalEnabled;
  const totalToPay = quoteQuery.data?.totalCents ?? cart?.totalCents ?? 0;
  const subtotal = quoteQuery.data?.subtotalCents ?? cart?.subtotalCents ?? 0;
  const shippingCents = quoteQuery.data?.shippingCents ?? cart?.shippingEstimateCents ?? 490;
  const codFeeCents = quoteQuery.data?.codFeeCents ?? (paymentMethod === 'CASH_ON_DELIVERY' ? settings.codFeeCents : 0);
  const discountCents = quoteQuery.data?.discountCents ?? cart?.discountCents ?? 0;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart?.items.length) return;

    if (!firstName.trim() || !lastName.trim() || !email.trim() || !phone.trim() || !line1.trim() || !postalCode.trim() || !city.trim()) {
      toast.error('Veuillez remplir tous les champs obligatoires de livraison.');
      return;
    }

    if (shippingMethodCode === 'RELAY' && !selectedRelay) {
      toast.error('Veuillez sélectionner un point relais.');
      return;
    }

    if (paymentMethod === 'CARD' && stripeMissingKeys) {
      toast.error(
        "Le paiement par carte bancaire est en cours d'activation. Veuillez choisir le paiement à la livraison.",
      );
      return;
    }

    if (paymentMethod === 'CARD' && settings.paymentMode === 'mock') {
      if (!cardNumber.trim() || !cardExp.trim() || !cardCvc.trim() || !cardHolder.trim()) {
        toast.error('Veuillez renseigner vos informations de carte bancaire.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const orderPayload = {
        email: email.trim(),
        phone: phone.trim(),
        shippingAddress: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          line1: line1.trim(),
          line2: line2.trim() || null,
          postalCode: postalCode.trim(),
          city: city.trim(),
          country,
          phone: phone.trim(),
        },
        shippingMethodCode,
        relayPoint: shippingMethodCode === 'RELAY' ? selectedRelay : undefined,
        paymentMethod,
        saveAddress: Boolean(user && saveAddress),
      };
      const checkoutSignature = JSON.stringify({
        orderPayload,
        totalToPay,
        itemCount: cart.itemCount,
      });

      let orderNumber: string;
      let guestAccessToken: string;
      let paymentType: CreateOrderResponse['payment']['type'];
      let clientSecret: string | undefined;
      let paypalOrderId: string | undefined;

      if (
        pendingMockOrder &&
        pendingMockOrder.signature === checkoutSignature &&
        settings.paymentMode === 'mock' &&
        paymentMethod === 'CARD'
      ) {
        orderNumber = pendingMockOrder.orderNumber;
        guestAccessToken = pendingMockOrder.guestAccessToken;
        paymentType = 'mock';
      } else {
        const orderRes = await apiClient.post<CreateOrderResponse>('/api/orders', orderPayload);
        orderNumber = orderRes.orderNumber;
        guestAccessToken = orderRes.guestAccessToken;
        paymentType = orderRes.payment.type;
        clientSecret = orderRes.payment.clientSecret;
        paypalOrderId = orderRes.payment.paypalOrderId;
      }

      try {
        window.sessionStorage.setItem(`sb_order_token_${orderNumber}`, guestAccessToken);
      } catch {
        // ignore storage errors
      }

      if (paymentType === 'stripe' && clientSecret) {
        setStripePending({
          orderNumber,
          guestAccessToken,
          clientSecret,
        });
        setSubmitting(false);
        return;
      }

      if (paymentType === 'mock' && (paymentMethod === 'CARD' || paymentMethod === 'PAYPAL')) {
        const payRes = await apiClient.post<{ status: 'PAID' | 'FAILED'; message?: string }>(
          '/api/payments/mock/confirm',
          paymentMethod === 'CARD'
            ? {
                orderNumber,
                guestAccessToken,
                cardNumber: cardNumber.replace(/\s+/g, ''),
                exp: cardExp.trim(),
                cvc: cardCvc.trim(),
                holderName: cardHolder.trim(),
              }
            : {
                orderNumber,
                guestAccessToken,
              },
        );
        if (payRes.status !== 'PAID') {
          setPendingMockOrder({
            orderNumber,
            guestAccessToken,
            signature: checkoutSignature,
          });
          toast.error(payRes.message || 'Paiement refusé par la banque.');
          setSubmitting(false);
          return;
        }
      } else if (paymentType === 'paypal') {
        await apiClient.post('/api/payments/paypal/capture', {
          orderNumber,
          paypalOrderId: paypalOrderId || `MOCK-PP-${orderNumber}`,
        });
      }

      setPendingMockOrder(null);
      await queryClient.invalidateQueries({ queryKey: ['cart'] });
      router.push(
        `/commande/confirmation/${orderNumber}?token=${encodeURIComponent(guestAccessToken)}`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la validation de commande.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SiteShell>
      <PageHero
        title="Finaliser ma commande"
        subtitle="Quelques étapes simples pour recevoir vos soins Saniya Beauty."
        align="left"
      />

      <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
        <Stepper currentStep={stripePending ? 2 : 1} />

        {isCartLoading ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-10 text-center text-sm text-cocoa">
            Chargement de votre commande...
          </div>
        ) : !cart || cart.items.length === 0 ? (
          <div className="rounded-2xl border border-border/80 bg-offwhite p-10 text-center">
            <h2 className="font-serif text-2xl font-semibold text-brown">
              Votre panier est actuellement vide
            </h2>
            <p className="mt-2 text-sm text-cocoa">
              Ajoutez des soins à votre panier avant de passer commande.
            </p>
            <Link
              href="/boutique"
              className="mt-5 inline-flex rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
            >
              Aller à la boutique
            </Link>
          </div>
        ) : stripePending && stripePromise ? (
          <div className="mx-auto max-w-xl py-4">
            <Elements
              stripe={stripePromise}
              options={{
                clientSecret: stripePending.clientSecret,
                locale: 'fr',
                appearance: {
                  theme: 'stripe',
                  variables: {
                    colorPrimary: '#626D48',
                    colorBackground: '#FFFDF9',
                    colorText: '#493024',
                    colorDanger: '#DC2626',
                    fontFamily: 'Manrope, system-ui, sans-serif',
                    borderRadius: '8px',
                  },
                },
              }}
            >
              <StripePaymentForm
                orderNumber={stripePending.orderNumber}
                guestAccessToken={stripePending.guestAccessToken}
                totalCents={totalToPay}
              />
            </Elements>
          </div>
        ) : (
          <form onSubmit={handleSubmitOrder} className="grid gap-8 lg:grid-cols-12">
            {/* Left Column: Address + Shipping */}
            <div className="space-y-6 lg:col-span-7">
              {/* 1. Adresse de livraison */}
              <section className="rounded-2xl border border-border/80 bg-beige/45 p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-5 w-5 text-green" strokeWidth={1.5} />
                  <h2 className="font-serif text-2xl font-semibold text-brown">
                    1. Adresse de livraison
                  </h2>
                </div>

                {user && addressesQuery.data && addressesQuery.data.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {addressesQuery.data.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => selectSavedAddress(addr)}
                        className="rounded-lg border border-border bg-offwhite px-3.5 py-1.5 text-xs font-medium text-brown hover:border-green hover:bg-green-pale"
                      >
                        {addr.line1}, {addr.city}
                        {addr.isDefault ? ' (par défaut)' : ''}
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="checkout-firstName" className="block text-xs font-semibold text-brown">
                      Prénom <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="checkout-firstName"
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Votre prénom"
                      className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-lastName" className="block text-xs font-semibold text-brown">
                      Nom <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="checkout-lastName"
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Votre nom"
                      className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-email" className="block text-xs font-semibold text-brown">
                      E-mail <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="votre@email.com"
                      className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-semibold text-brown">
                      Téléphone <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="06 00 00 00 00"
                      className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label htmlFor="checkout-line1" className="block text-xs font-semibold text-brown">
                    Adresse <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="checkout-line1"
                    type="text"
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="Numéro et nom de rue"
                    className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                  />
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label htmlFor="checkout-line2" className="block text-xs font-semibold text-brown">
                      Complément d’adresse (facultatif)
                    </label>
                    <input
                      id="checkout-line2"
                      type="text"
                      value={line2}
                      onChange={(e) => setLine2(e.target.value)}
                      placeholder="Bâtiment, étage, etc."
                      className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="checkout-postalCode" className="block text-xs font-semibold text-brown">
                      Code postal <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="checkout-postalCode"
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="75012"
                      className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="checkout-city" className="block text-xs font-semibold text-brown">
                      Ville <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Votre ville"
                      className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label htmlFor="checkout-country" className="block text-xs font-semibold text-brown">
                    Pays <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="checkout-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                {user && (
                  <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-brown">
                    <input
                      type="checkbox"
                      checked={saveAddress}
                      onChange={(e) => setSaveAddress(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-green"
                    />
                    <span>Enregistrer cette adresse dans mon carnet d’adresses</span>
                  </label>
                )}
              </section>

              {/* 2. Mode de livraison */}
              <section className="rounded-2xl border border-border/80 bg-beige/45 p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <Truck className="h-5 w-5 text-green" strokeWidth={1.5} />
                  <h2 className="font-serif text-2xl font-semibold text-brown">
                    2. Mode de livraison
                  </h2>
                </div>

                <div className="mt-4 space-y-3">
                  {shippingMethods.map((method) => {
                    const selected = shippingMethodCode === method.code;
                    const isFree =
                      country === 'FR' && subtotal >= settings.freeShippingThresholdCents;
                    return (
                      <label
                        key={method.code}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3.5 transition',
                          selected
                            ? 'border-green bg-green-pale/80 shadow-sm'
                            : 'border-border bg-offwhite hover:bg-cream/60',
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shippingMethod"
                            value={method.code}
                            checked={selected}
                            onChange={() => setShippingMethodCode(method.code)}
                            className="h-4 w-4 accent-green"
                          />
                          {method.code === 'RELAY' ? (
                            <Store className="h-5 w-5 text-brown/80" strokeWidth={1.5} />
                          ) : (
                            <Truck className="h-5 w-5 text-brown/80" strokeWidth={1.5} />
                          )}
                          <div>
                            <p className="text-sm font-semibold text-brown">{method.name}</p>
                            <p className="text-xs text-cocoa">{method.delay}</p>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-brown">
                          {isFree ? 'Offerte' : formatPrice(method.priceCents)}
                        </span>
                      </label>
                    );
                  })}
                </div>

                {shippingMethodCode === 'RELAY' && (
                  <div className="mt-4 rounded-xl border border-border bg-offwhite p-4">
                    <p className="text-xs font-semibold text-brown">
                      Choisir votre point relais
                    </p>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        aria-label="Code postal pour rechercher un point relais"
                        value={relaySearchCp}
                        onChange={(e) => setRelaySearchCp(e.target.value)}
                        placeholder="Code postal (ex: 75012)"
                        className="flex-1 rounded-lg border border-border bg-offwhite px-3 py-2 text-xs text-brown focus:border-green focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleFetchRelays}
                        disabled={loadingRelays}
                        className="rounded-lg bg-brown px-4 py-2 text-xs font-medium text-white hover:bg-brown-dark"
                      >
                        {loadingRelays ? 'Recherche...' : 'Rechercher'}
                      </button>
                    </div>
                    {relayPoints.length > 0 && (
                      <>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {RELAY_CARRIER_FILTERS.map((f) => (
                            <button
                              key={f.code || 'ALL'}
                              type="button"
                              onClick={() => {
                                setRelayNetworkFilter(f.code);
                                const targetCp = (relaySearchCp || postalCode).trim();
                                if (targetCp) loadRelayPoints(targetCp, f.code);
                              }}
                              className={cn(
                                'rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                                relayNetworkFilter === f.code
                                  ? 'border-green bg-green text-white'
                                  : 'border-border bg-cream/60 text-brown hover:border-green',
                              )}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>

                        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                          {relayPoints.map((pt) => {
                            const distLabel =
                              typeof pt.distanceMeters === 'number'
                                ? pt.distanceMeters < 1000
                                  ? `à ${pt.distanceMeters} m`
                                  : `à ${(pt.distanceMeters / 1000).toFixed(1).replace('.', ',')} km`
                                : null;
                            return (
                              <label
                                key={pt.id}
                                className={cn(
                                  'flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs',
                                  selectedRelay?.id === pt.id
                                    ? 'border-green bg-green-pale/60'
                                    : 'border-border/70',
                                )}
                              >
                                <input
                                  type="radio"
                                  name="relayPoint"
                                  checked={selectedRelay?.id === pt.id}
                                  onChange={() => setSelectedRelay(pt)}
                                  className="mt-0.5 accent-green"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {pt.carrierLabel && (
                                      <span className="rounded bg-beige px-1.5 py-0.5 text-[10px] font-semibold text-brown">
                                        {pt.carrierLabel}
                                      </span>
                                    )}
                                    <span className="font-semibold text-brown">{pt.name}</span>
                                    {distLabel && (
                                      <span className="ml-auto text-[11px] text-cocoa">
                                        {distLabel}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-cocoa">
                                    {pt.address}, {pt.postalCode} {pt.city}
                                  </p>
                                  {pt.hours && <p className="text-cocoa/80">{pt.hours}</p>}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </section>

              <Link
                href="/panier"
                className="inline-flex items-center gap-2 text-sm font-medium text-brown hover:text-green"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                <span>Retour au panier</span>
              </Link>
            </div>

            {/* Right Column: Order Summary + Payment */}
            <div className="space-y-6 lg:col-span-5">
              {/* Votre commande */}
              <section className="rounded-2xl border border-border/80 bg-beige/45 p-6 shadow-sm">
                <h2 className="font-serif text-xl font-semibold text-brown">
                  Votre commande{' '}
                  <span className="font-sans text-sm font-normal text-cocoa">
                    ({cart.itemCount} article{cart.itemCount > 1 ? 's' : ''})
                  </span>
                </h2>

                <div className="mt-4 divide-y divide-border/60">
                  {cart.items.map((item) => (
                    <div key={item.productId} className="flex items-center gap-3 py-3">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-14 w-14 rounded-lg border border-border/60 bg-[#FBEBEC] object-contain p-1"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-brown">{item.name}</p>
                        <p className="text-xs text-cocoa">{item.volumeMl} ml</p>
                      </div>
                      <span className="text-xs text-cocoa">x{item.quantity}</span>
                      <span className="text-sm font-semibold text-brown">
                        {formatPrice(item.lineTotalCents)}
                      </span>
                    </div>
                  ))}
                </div>

                {!cart.promo && (
                  <div className="mt-3 flex gap-2 border-t border-border/60 pt-3">
                    <input
                      type="text"
                      aria-label="Code promo"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Code promo"
                      className="min-w-0 flex-1 rounded-lg border border-border bg-offwhite px-3 py-1.5 text-xs text-brown focus:border-green focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!promoInput.trim()) return;
                        await applyPromo(promoInput.trim().toUpperCase());
                        setPromoInput('');
                      }}
                      className="rounded-lg bg-brown px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brown-dark"
                    >
                      OK
                    </button>
                  </div>
                )}

                <div className="mt-4 space-y-2 border-t border-border/60 pt-4 text-sm">
                  <div className="flex justify-between">
                    <span>Sous-total</span>
                    <span className="font-semibold text-brown">{formatPrice(subtotal)}</span>
                  </div>
                  {discountCents > 0 && (
                    <div className="flex justify-between text-green-dark">
                      <span>Remise</span>
                      <span className="font-semibold">-{formatPrice(discountCents)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Livraison</span>
                    <span className="font-semibold text-brown">
                      {shippingCents === 0 ? 'Offerte' : formatPrice(shippingCents)}
                    </span>
                  </div>
                  {codFeeCents > 0 && (
                    <div className="flex justify-between">
                      <span>Frais paiement à la livraison</span>
                      <span className="font-semibold text-brown">{formatPrice(codFeeCents)}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl border border-sage/50 bg-green-pale px-4 py-3">
                  <span className="font-serif text-lg font-semibold text-brown">
                    Total à payer
                  </span>
                  <span className="text-xl font-semibold text-brown">
                    {formatPrice(totalToPay)}
                  </span>
                </div>
              </section>

              {/* 3. Mode de paiement */}
              <section className="rounded-2xl border border-border/80 bg-beige/45 p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="h-5 w-5 text-green" strokeWidth={1.5} />
                  <h2 className="font-serif text-xl font-semibold text-brown">
                    3. Mode de paiement
                  </h2>
                </div>

                <div className="mt-4 space-y-3">
                  {/* Carte bancaire */}
                  <div
                    className={cn(
                      'rounded-xl border p-4 transition',
                      paymentMethod === 'CARD'
                        ? 'border-green bg-offwhite shadow-sm'
                        : 'border-border bg-offwhite/70',
                    )}
                  >
                    <label className="flex cursor-pointer items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === 'CARD'}
                          onChange={() => setPaymentMethod('CARD')}
                          className="h-4 w-4 accent-green"
                        />
                        <span className="text-sm font-semibold text-brown">Carte bancaire</span>
                      </div>
                      <PaymentBadges includeCB />
                    </label>

                    {paymentMethod === 'CARD' && settings.paymentMode === 'stripe' && (
                      <div className="mt-3 border-t border-border/60 pt-3">
                        {settings.stripePublishableKey ? (
                          <p className="text-xs text-cocoa">
                            Paiement 100 % sécurisé via Stripe — vous saisirez vos coordonnées bancaires à l&apos;étape suivante.
                          </p>
                        ) : (
                          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                            Le paiement par carte bancaire est en cours d&apos;activation. Vous pouvez finaliser votre commande dès maintenant via le paiement à la livraison.
                          </p>
                        )}
                      </div>
                    )}

                    {paymentMethod === 'CARD' && settings.paymentMode === 'mock' && (
                      <div className="mt-4 space-y-3 border-t border-border/60 pt-3">
                        <div>
                          <label htmlFor="card-holder" className="block text-xs font-medium text-brown">
                            Titulaire de la carte
                          </label>
                          <input
                            id="card-holder"
                            type="text"
                            value={cardHolder}
                            onChange={(e) => setCardHolder(e.target.value)}
                            placeholder="Marie Kouadio"
                            className="mt-1 w-full rounded-lg border border-border bg-offwhite px-3 py-2 text-xs text-brown focus:border-green focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="card-number" className="block text-xs font-medium text-brown">
                            Numéro de carte
                          </label>
                          <input
                            id="card-number"
                            type="text"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value)}
                            placeholder="4242 4242 4242 4242"
                            className="mt-1 w-full rounded-lg border border-border bg-offwhite px-3 py-2 text-xs text-brown focus:border-green focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="card-exp" className="block text-xs font-medium text-brown">
                              Expiration
                            </label>
                            <input
                              id="card-exp"
                              type="text"
                              value={cardExp}
                              onChange={(e) => setCardExp(e.target.value)}
                              placeholder="12/28"
                              className="mt-1 w-full rounded-lg border border-border bg-offwhite px-3 py-2 text-xs text-brown focus:border-green focus:outline-none"
                            />
                          </div>
                          <div>
                            <label htmlFor="card-cvc" className="block text-xs font-medium text-brown">
                              CVC
                            </label>
                            <input
                              id="card-cvc"
                              type="text"
                              value={cardCvc}
                              onChange={(e) => setCardCvc(e.target.value)}
                              placeholder="123"
                              className="mt-1 w-full rounded-lg border border-border bg-offwhite px-3 py-2 text-xs text-brown focus:border-green focus:outline-none"
                            />
                          </div>
                        </div>
                        <p className="text-[11px] text-cocoa">
                          Mode test : utilisez 4242 4242 4242 4242 (acceptée) ou 4000 0000 0000 0002 (refusée).
                        </p>
                      </div>
                    )}
                  </div>

                  {/* PayPal */}
                  {showPaypal && (
                    <label
                      className={cn(
                        'flex cursor-pointer items-center justify-between rounded-xl border p-4 transition',
                        paymentMethod === 'PAYPAL'
                          ? 'border-green bg-offwhite shadow-sm'
                          : 'border-border bg-offwhite/70',
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === 'PAYPAL'}
                          onChange={() => setPaymentMethod('PAYPAL')}
                          className="h-4 w-4 accent-green"
                        />
                        <span className="text-sm font-semibold text-brown">PayPal</span>
                      </div>
                      <span className="text-xs font-bold italic text-[#003087]">PayPal</span>
                    </label>
                  )}

                  {/* Paiement à la livraison */}
                  <label
                    className={cn(
                      'flex cursor-pointer items-start gap-2.5 rounded-xl border p-4 transition',
                      paymentMethod === 'CASH_ON_DELIVERY'
                        ? 'border-green bg-offwhite shadow-sm'
                        : 'border-border bg-offwhite/70',
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'CASH_ON_DELIVERY'}
                      onChange={() => setPaymentMethod('CASH_ON_DELIVERY')}
                      className="mt-0.5 h-4 w-4 accent-green"
                    />
                    <div>
                      <p className="text-sm font-semibold text-brown">Paiement à la livraison</p>
                      <p className="text-xs text-cocoa">
                        (frais supplémentaires : {formatPrice(settings.codFeeCents)})
                      </p>
                    </div>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-green px-6 py-3.5 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark disabled:opacity-60 sm:text-base"
                >
                  <Lock className="h-4 w-4" strokeWidth={1.5} />
                  <span>
                    {submitting
                      ? 'Traitement en cours...'
                      : paymentMethod === 'CASH_ON_DELIVERY'
                        ? `Confirmer (${formatPrice(totalToPay)})`
                        : `Payer ${formatPrice(totalToPay)}`}
                  </span>
                </button>

                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-cocoa">
                  <ShieldCheck className="h-4 w-4 text-green" strokeWidth={1.5} />
                  <span>Paiement 100 % sécurisé</span>
                </p>
              </section>
            </div>
          </form>
        )}
      </div>

      <ReassuranceBar variant={5} />
    </SiteShell>
  );
}
