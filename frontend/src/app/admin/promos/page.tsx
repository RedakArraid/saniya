'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Euro,
  Gift,
  Pencil,
  Percent,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { cn, formatDate, formatPrice } from '@/lib/format';
import type {
  ProductDetail,
  PromoCodeAdmin,
  PromoScope,
  PromoType,
  Range,
} from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

const PROMO_TYPE_CARDS: {
  type: PromoType;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone: string;
}[] = [
  {
    type: 'FIXED',
    label: 'Réduction',
    sublabel: 'Montant en €',
    icon: Euro,
    tone: 'bg-[#E9DDCE] text-brown border-[#BC916A]/50',
  },
  {
    type: 'PERCENT',
    label: 'Réduction',
    sublabel: 'En pourcentage %',
    icon: Percent,
    tone: 'bg-[#E4E9DD] text-green-dark border-sage/60',
  },
  {
    type: 'FREE_SHIPPING',
    label: 'Livraison gratuite',
    sublabel: 'Frais offerts',
    icon: Truck,
    tone: 'bg-[#F6DEC2]/80 text-brown border-[#BC916A]/40',
  },
  {
    type: 'SALE_PRICE',
    label: 'Prix promotionnel',
    sublabel: 'Prix fixe / article',
    icon: Tag,
    tone: 'bg-[#E4C9EE]/60 text-brown border-[#C9A0DC]/60',
  },
  {
    type: 'BUY_X_GET_Y',
    label: 'X acheté, Y offert',
    sublabel: 'Offre duo / lot',
    icon: Gift,
    tone: 'bg-[#DCE19D]/65 text-brown border-green/40',
  },
];

function formatPromoBadge(p: PromoCodeAdmin): string {
  switch (p.type) {
    case 'PERCENT':
      return `-${p.value} %`;
    case 'FIXED':
      return `-${formatPrice(p.value)}`;
    case 'FREE_SHIPPING':
      return 'Livraison offerte';
    case 'SALE_PRICE':
      return `Prix promo ${formatPrice(p.value)}`;
    case 'BUY_X_GET_Y': {
      const x = Math.max(1, p.buyQuantity ?? 1);
      const y = Math.max(1, p.getQuantity ?? 1);
      return `${x} acheté${x > 1 ? 's' : ''}, ${y} offert${y > 1 ? 's' : ''}`;
    }
    default:
      return 'Offre';
  }
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export default function AdminPromosPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PromoCodeAdmin | null>(null);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<PromoType>('BUY_X_GET_Y');
  const [value, setValue] = useState('10');
  const [buyQuantity, setBuyQuantity] = useState('1');
  const [getQuantity, setGetQuantity] = useState('1');
  const [scope, setScope] = useState<PromoScope>('ALL');
  const [rangeId, setRangeId] = useState('');
  const [productIds, setProductIds] = useState<string[]>([]);
  const [isAutoApply, setIsAutoApply] = useState(false);
  const [showBanner, setShowBanner] = useState(true);
  const [minSubtotalEuros, setMinSubtotalEuros] = useState('0');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [maxUsesPerCustomer, setMaxUsesPerCustomer] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const promosQuery = useQuery({
    queryKey: ['admin-promos'],
    queryFn: () => apiClient.get<PromoCodeAdmin[]>('/api/admin/promos'),
  });

  const rangesQuery = useQuery({
    queryKey: ['admin-ranges'],
    queryFn: () => apiClient.get<Range[]>('/api/ranges'),
  });

  const productsQuery = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => apiClient.get<(ProductDetail & { isActive: boolean })[]>('/api/admin/products'),
  });

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setDescription('');
    setType('FIXED');
    setValue('5.00');
    setBuyQuantity('1');
    setGetQuantity('1');
    setScope('ALL');
    setRangeId(rangesQuery.data?.[0]?.id ?? '');
    setProductIds([]);
    setIsAutoApply(false);
    setShowBanner(true);
    setMinSubtotalEuros('0');
    setStartsAt('');
    setEndsAt('');
    setMaxUses('');
    setMaxUsesPerCustomer('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (p: PromoCodeAdmin) => {
    setEditing(p);
    setCode(p.code);
    setDescription(p.description || '');
    setType(p.type);
    setValue(
      p.type === 'FIXED' || p.type === 'SALE_PRICE'
        ? (p.value / 100).toFixed(2)
        : String(p.value),
    );
    setBuyQuantity(String(p.buyQuantity ?? 1));
    setGetQuantity(String(p.getQuantity ?? 1));
    setScope(p.scope ?? 'ALL');
    setRangeId(p.rangeId ?? rangesQuery.data?.[0]?.id ?? '');
    setProductIds(p.productIds ?? []);
    setIsAutoApply(Boolean(p.isAutoApply));
    setShowBanner(Boolean(p.showBanner));
    setMinSubtotalEuros((p.minSubtotalCents / 100).toFixed(2));
    setStartsAt(toDateInputValue(p.startsAt));
    setEndsAt(toDateInputValue(p.endsAt));
    setMaxUses(p.maxUses ? String(p.maxUses) : '');
    setMaxUsesPerCustomer(p.maxUsesPerCustomer ? String(p.maxUsesPerCustomer) : '');
    setIsActive(p.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scope === 'RANGE' && !rangeId) {
      toast.error('Veuillez sélectionner une gamme.');
      return;
    }
    if (scope === 'PRODUCTS' && productIds.length === 0) {
      toast.error('Veuillez sélectionner au moins un produit.');
      return;
    }
    setSaving(true);
    try {
      const numericVal = parseFloat(value.replace(',', '.')) || 0;
      const isMoney = type === 'FIXED' || type === 'SALE_PRICE';
      const isBogo = type === 'BUY_X_GET_Y';
      const payload = {
        code: code.trim().toUpperCase(),
        description: description.trim() || null,
        type,
        value:
          type === 'FREE_SHIPPING' || isBogo
            ? 0
            : isMoney
              ? Math.round(numericVal * 100)
              : Math.round(numericVal),
        buyQuantity: isBogo ? Math.max(1, parseInt(buyQuantity, 10) || 1) : null,
        getQuantity: isBogo ? Math.max(1, parseInt(getQuantity, 10) || 1) : null,
        scope,
        rangeId: scope === 'RANGE' ? rangeId : null,
        productIds: scope === 'PRODUCTS' ? productIds : [],
        isAutoApply,
        showBanner,
        minSubtotalCents: Math.round(
          (parseFloat(minSubtotalEuros.replace(',', '.')) || 0) * 100,
        ),
        startsAt: startsAt ? new Date(`${startsAt}T00:00:00.000Z`).toISOString() : null,
        endsAt: endsAt ? new Date(`${endsAt}T23:59:59.999Z`).toISOString() : null,
        maxUses: maxUses.trim() ? Math.max(1, parseInt(maxUses, 10) || 1) : null,
        maxUsesPerCustomer: maxUsesPerCustomer.trim()
          ? Math.max(1, parseInt(maxUsesPerCustomer, 10) || 1)
          : null,
        isActive,
      };
      if (editing) {
        await apiClient.patch(`/api/admin/promos/${editing.id}`, payload);
        toast.success('Coupon mis à jour.');
      } else {
        await apiClient.post('/api/admin/promos', payload);
        toast.success('Coupon créé.');
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-promos'] }),
        queryClient.invalidateQueries({ queryKey: ['public-settings'] }),
        queryClient.invalidateQueries({ queryKey: ['cart'] }),
      ]);
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Supprimer ce coupon / code promo ?')) return;
    try {
      await apiClient.delete(`/api/admin/promos/${id}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-promos'] }),
        queryClient.invalidateQueries({ queryKey: ['public-settings'] }),
      ]);
      toast.success('Coupon supprimé.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const handleCopyLink = async (promoCode: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://saniyabeauty.com';
    const url = `${origin}/boutique?promo=${encodeURIComponent(promoCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`Lien copié : ${url}`);
    } catch {
      toast.info(url);
    }
  };

  const promos = promosQuery.data ?? [];
  const ranges = rangesQuery.data ?? [];
  const products = productsQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">
              Coupons & Promotions
            </h1>
            <p className="text-sm text-cocoa">
              Créez des codes promo, offres automatiques, prix promotionnels et offres « 1 acheté, 1 offert ».
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Nouveau coupon</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border/80 bg-offwhite shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
              <tr>
                <th className="px-4 py-3">Coupon / Offre</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Ciblage</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Utilisations</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {promos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-cocoa">
                    Aucun coupon configuré pour le moment.
                  </td>
                </tr>
              ) : (
                promos.map((p) => (
                  <tr key={p.id} className="hover:bg-cream/30">
                    <td className="px-4 py-3">
                      <p className="font-bold text-brown">{p.code}</p>
                      {p.description && (
                        <p className="text-xs text-cocoa">{p.description}</p>
                      )}
                      {(p.startsAt || p.endsAt) && (
                        <p className="mt-0.5 text-[11px] text-cocoa/80">
                          {p.startsAt ? `Du ${formatDate(p.startsAt)}` : ''}
                          {p.endsAt ? ` au ${formatDate(p.endsAt)}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-green-pale px-2.5 py-0.5 text-xs font-semibold text-green-dark">
                        {formatPromoBadge(p)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-brown">
                      {p.scope === 'RANGE'
                        ? `Gamme : ${p.range?.name || '—'}`
                        : p.scope === 'PRODUCTS'
                          ? `${p.productIds?.length ?? 0} produit(s)`
                          : 'Tout le catalogue'}
                      {p.minSubtotalCents > 0 && (
                        <p className="text-[11px] text-cocoa">
                          Min. {formatPrice(p.minSubtotalCents)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                            p.isAutoApply
                              ? 'bg-yellow-range text-brown'
                              : 'bg-beige text-brown',
                          )}
                        >
                          {p.isAutoApply ? 'Auto' : 'Code'}
                        </span>
                        {p.showBanner && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sage/60 bg-offwhite px-2 py-0.5 text-[10px] font-medium text-green-dark">
                            <Sparkles className="h-2.5 w-2.5" strokeWidth={1.5} />
                            Badge
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-brown">
                      {p.usedCount}
                      {p.maxUses ? ` / ${p.maxUses}` : ''}
                      {p.maxUsesPerCustomer ? (
                        <p className="text-[11px] text-cocoa">
                          {p.maxUsesPerCustomer}/client
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.isActive
                            ? 'bg-green-pale text-green-dark'
                            : 'bg-beige text-brown/70'
                        }`}
                      >
                        {p.isActive ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {!p.isAutoApply && (
                          <button
                            type="button"
                            onClick={() => handleCopyLink(p.code)}
                            title="Copier le lien promo"
                            className="rounded-lg border border-border p-1.5 text-brown hover:bg-beige"
                          >
                            <Copy className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="Modifier"
                          className="rounded-lg border border-border p-1.5 text-brown hover:bg-beige"
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          title="Supprimer"
                          className="rounded-lg border border-border p-1.5 text-red-700 hover:bg-pink-range"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? `Modifier ${editing.code}` : 'Nouveau coupon'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-border bg-offwhite p-6 shadow-sm sm:p-7">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-serif text-2xl font-semibold text-brown">
                {editing ? `Modifier ${editing.code}` : 'Nouveau coupon'}
              </h2>
              <button
                type="button"
                aria-label="Fermer la fenêtre coupon"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-5">
              {/* Visual 5-type selector */}
              <div>
                <p className="text-xs font-semibold text-brown">
                  Sélectionnez le type de coupon que vous souhaitez proposer :
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {PROMO_TYPE_CARDS.map((card) => {
                    const Icon = card.icon;
                    const active = type === card.type;
                    return (
                      <button
                        key={card.type}
                        type="button"
                        onClick={() => {
                          setType(card.type);
                          if (card.type === 'PERCENT' && parseFloat(value) > 100) {
                            setValue('10');
                          }
                        }}
                        className={cn(
                          'flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition',
                          card.tone,
                          active
                            ? 'ring-2 ring-green ring-offset-2 ring-offset-offwhite'
                            : 'opacity-80 hover:opacity-100',
                        )}
                      >
                        <Icon className="h-5 w-5" strokeWidth={1.5} />
                        <span className="text-xs font-semibold leading-tight">
                          {card.label}
                        </span>
                        <span className="text-[10px] opacity-80">{card.sublabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Code / identifiant *
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder={
                      type === 'BUY_X_GET_Y' ? 'DUO1OFFERT' : 'BIENVENUE10'
                    }
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Description (affichée en boutique)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ex: Offre spéciale week-end"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>

              {/* Dynamic value fields */}
              {type === 'BUY_X_GET_Y' ? (
                <div className="rounded-2xl border border-sage/60 bg-green-pale/45 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-brown">
                      Configuration « X acheté, Y offert »
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setBuyQuantity('1');
                          setGetQuantity('1');
                        }}
                        className="rounded-lg border border-border bg-offwhite px-2.5 py-1 text-[11px] font-medium text-brown hover:bg-beige"
                      >
                        1 acheté = 1 offert
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBuyQuantity('2');
                          setGetQuantity('1');
                        }}
                        className="rounded-lg border border-border bg-offwhite px-2.5 py-1 text-[11px] font-medium text-brown hover:bg-beige"
                      >
                        2 achetés = 1 offert
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-brown">
                        Quantité achetée (X)
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={buyQuantity}
                        onChange={(e) => setBuyQuantity(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-brown"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-brown">
                        Quantité offerte (Y)
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={getQuantity}
                        onChange={(e) => setGetQuantity(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-brown"
                      />
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-cocoa">
                    Les articles offerts sont automatiquement les moins chers parmi les articles éligibles du panier.
                  </p>
                </div>
              ) : type !== 'FREE_SHIPPING' ? (
                <div className="max-w-xs">
                  <label className="block text-xs font-semibold text-brown">
                    {type === 'PERCENT'
                      ? 'Réduction (%)'
                      : type === 'SALE_PRICE'
                        ? 'Prix promotionnel unitaire (€)'
                        : 'Montant de la réduction (€)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder={type === 'PERCENT' ? '15' : '7.90'}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                  {type === 'SALE_PRICE' && (
                    <p className="mt-1 text-[11px] text-cocoa">
                      Chaque article éligible plus cher que ce prix passera à ce tarif.
                    </p>
                  )}
                </div>
              ) : null}

              {/* Scope */}
              <div className="space-y-2.5 rounded-2xl border border-border/80 bg-cream/50 p-4">
                <label className="block text-xs font-semibold text-brown">
                  S’applique à
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'ALL' as PromoScope, label: 'Tout le catalogue' },
                    { key: 'RANGE' as PromoScope, label: 'Une gamme' },
                    { key: 'PRODUCTS' as PromoScope, label: 'Produits spécifiques' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setScope(opt.key)}
                      className={cn(
                        'rounded-lg px-3.5 py-1.5 text-xs font-medium transition',
                        scope === opt.key
                          ? 'bg-brown text-white'
                          : 'border border-border bg-offwhite text-brown hover:bg-beige',
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {scope === 'RANGE' && (
                  <select
                    value={rangeId}
                    onChange={(e) => setRangeId(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-brown sm:max-w-xs"
                  >
                    {ranges.map((r) => (
                      <option key={r.id || r.slug} value={r.id || ''}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                )}

                {scope === 'PRODUCTS' && (
                  <div className="mt-2 grid max-h-40 gap-2 overflow-y-auto rounded-xl border border-border bg-white p-3 sm:grid-cols-2">
                    {products.map((prod) => (
                      <label
                        key={prod.id}
                        className="flex cursor-pointer items-center gap-2 text-xs text-brown"
                      >
                        <input
                          type="checkbox"
                          checked={productIds.includes(prod.id)}
                          onChange={() =>
                            setProductIds((prev) =>
                              prev.includes(prod.id)
                                ? prev.filter((id) => id !== prod.id)
                                : [...prev, prod.id],
                            )
                          }
                          className="h-3.5 w-3.5 accent-green"
                        />
                        <span className="truncate">
                          {prod.name} ({formatPrice(prod.priceCents)})
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Limits & dates */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Min. panier (€)
                  </label>
                  <input
                    type="text"
                    value={minSubtotalEuros}
                    onChange={(e) => setMinSubtotalEuros(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Limite globale
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                    placeholder="Illimité"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Limite / client
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxUsesPerCustomer}
                    onChange={(e) => setMaxUsesPerCustomer(e.target.value)}
                    placeholder="Illimité"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Date de début (optionnel)
                  </label>
                  <input
                    type="date"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Date de fin (optionnel)
                  </label>
                  <input
                    type="date"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex items-center gap-2 text-sm text-brown">
                  <input
                    type="checkbox"
                    checked={isAutoApply}
                    onChange={(e) => setIsAutoApply(e.target.checked)}
                    className="h-4 w-4 accent-green"
                  />
                  <span>Application automatique au panier (sans code)</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-brown">
                  <input
                    type="checkbox"
                    checked={showBanner}
                    onChange={(e) => setShowBanner(e.target.checked)}
                    className="h-4 w-4 accent-green"
                  />
                  <span>Afficher le badge sur la boutique</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-brown">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-green"
                  />
                  <span>Actif</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-brown"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-green px-6 py-2 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
                >
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
