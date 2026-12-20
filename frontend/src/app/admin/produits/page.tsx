'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Layers, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { cn, formatPrice } from '@/lib/format';
import type { Need, ProductDetail, Range } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

type AdminProduct = ProductDetail & {
  isActive: boolean;
  rangeId?: string;
  pendingRestockCount?: number;
};

type VariantFormRow = {
  key: string;
  id?: string;
  optionType: string;
  optionValue: string;
  colorHex: string;
  sku: string;
  priceEuros: string;
  salePriceEuros: string;
  volumeMl: string;
  stock: string;
  imageUrl: string;
  isActive: boolean;
};

const EMPTY_PRODUCT = {
  name: '',
  slug: '',
  rangeSlug: 'corps',
  subtitle: '',
  labelTagline: 'Soin naturel',
  labelTarget: 'Tous types',
  shortDescription: '',
  description: '',
  benefitsText: '',
  usage: '',
  priceEuros: '15.90',
  isOnSale: false,
  discountMode: 'FIXED' as 'PERCENT' | 'FIXED',
  discountValue: '',
  salePriceEuros: '',
  showUnitPrice: false,
  volumeMl: '200',
  stock: '100',
  lowStockThreshold: '',
  isComingSoon: false,
  isBestSeller: false,
  isActive: true,
  notifyRestockSubscribers: true,
};

function parseEuros(raw: string): number {
  const n = parseFloat(String(raw || '').replace(',', '.'));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function fmtEurosInput(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return rounded % 1 === 0 ? String(rounded) : rounded.toFixed(2);
}

export default function AdminProduitsPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [variants, setVariants] = useState<VariantFormRow[]>([]);
  const [selectedNeeds, setSelectedNeeds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const productsQuery = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => apiClient.get<AdminProduct[]>('/api/admin/products'),
  });

  const rangesQuery = useQuery({
    queryKey: ['admin-ranges'],
    queryFn: () => apiClient.get<Range[]>('/api/ranges'),
  });

  const needsQuery = useQuery({
    queryKey: ['admin-needs'],
    queryFn: () => apiClient.get<Need[]>('/api/needs'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_PRODUCT);
    setVariants([]);
    setSelectedNeeds([]);
    setModalOpen(true);
  };

  const openEdit = (p: AdminProduct) => {
    const baseEuros = p.priceCents / 100;
    const onSale =
      p.salePriceCents !== null &&
      p.salePriceCents !== undefined &&
      p.salePriceCents < p.priceCents;
    const saleEuros = onSale ? (p.salePriceCents! / 100) : baseEuros;
    const diffEuros = Math.max(0, baseEuros - saleEuros);

    setEditing(p);
    setForm({
      name: p.name,
      slug: p.slug,
      rangeSlug: p.range?.slug || 'corps',
      subtitle: p.subtitle || '',
      labelTagline: p.labelTagline || '',
      labelTarget: p.labelTarget || '',
      shortDescription: p.shortDescription || '',
      description: p.description || '',
      benefitsText: (p.benefits ?? []).join('\n'),
      usage: p.usage || '',
      priceEuros: fmtEurosInput(baseEuros),
      isOnSale: onSale,
      discountMode: 'FIXED',
      discountValue: onSale ? fmtEurosInput(diffEuros) : '',
      salePriceEuros: onSale ? fmtEurosInput(saleEuros) : '',
      showUnitPrice: Boolean(p.showUnitPrice),
      volumeMl: String(p.volumeMl ?? 200),
      stock: String(p.stock ?? 0),
      lowStockThreshold:
        p.customLowStockThreshold !== null && p.customLowStockThreshold !== undefined
          ? String(p.customLowStockThreshold)
          : '',
      isComingSoon: Boolean(p.isComingSoon),
      isBestSeller: Boolean(p.isBestSeller),
      isActive: p.isActive !== false,
      notifyRestockSubscribers: true,
    });
    setVariants(
      (p.variants ?? []).map((v, idx) => ({
        key: v.id || `var-${idx}`,
        id: v.id,
        optionType: v.optionType || 'Taille',
        optionValue: v.optionValue || '',
        colorHex: v.colorHex || '',
        sku: v.sku || '',
        priceEuros: fmtEurosInput(v.priceCents / 100),
        salePriceEuros:
          v.salePriceCents !== null && v.salePriceCents !== undefined
            ? fmtEurosInput(v.salePriceCents / 100)
            : '',
        volumeMl: v.volumeMl !== null && v.volumeMl !== undefined ? String(v.volumeMl) : '',
        stock: String(v.stock ?? 0),
        imageUrl: v.imageUrl || '',
        isActive: v.isActive !== false,
      })),
    );
    setSelectedNeeds((p.needs ?? []).map((n) => n.slug));
    setModalOpen(true);
  };

  // Bidirectional price / discount / sale price sync
  const handleBasePriceChange = (rawPrice: string) => {
    const base = parseEuros(rawPrice);
    if (!form.isOnSale) {
      setForm({ ...form, priceEuros: rawPrice });
      return;
    }
    const disc = parseEuros(form.discountValue);
    const nextSale =
      form.discountMode === 'PERCENT'
        ? Math.max(0, base * (1 - Math.min(99, disc) / 100))
        : Math.max(0, base - disc);
    setForm({
      ...form,
      priceEuros: rawPrice,
      salePriceEuros: base > 0 ? fmtEurosInput(nextSale) : '',
    });
  };

  const handleToggleSale = (enabled: boolean) => {
    if (!enabled) {
      setForm({ ...form, isOnSale: false });
      return;
    }
    const base = parseEuros(form.priceEuros);
    const existingSale = form.salePriceEuros.trim() ? parseEuros(form.salePriceEuros) : null;
    if (existingSale !== null && existingSale < base) {
      const diff =
        form.discountMode === 'PERCENT'
          ? Math.round(((base - existingSale) / Math.max(0.01, base)) * 100)
          : Math.max(0, base - existingSale);
      setForm({
        ...form,
        isOnSale: true,
        discountValue: fmtEurosInput(diff),
      });
    } else {
      setForm({
        ...form,
        isOnSale: true,
        discountValue: form.discountValue || '0',
        salePriceEuros: fmtEurosInput(base),
      });
    }
  };

  const handleDiscountModeChange = (mode: 'PERCENT' | 'FIXED') => {
    const base = parseEuros(form.priceEuros);
    const sale = form.salePriceEuros.trim() ? parseEuros(form.salePriceEuros) : base;
    const diffEuros = Math.max(0, base - sale);
    const nextDisc =
      mode === 'PERCENT'
        ? base > 0
          ? Math.round((diffEuros / base) * 100)
          : 0
        : diffEuros;
    setForm({
      ...form,
      discountMode: mode,
      discountValue: fmtEurosInput(nextDisc),
    });
  };

  const handleDiscountValueChange = (rawDisc: string) => {
    const base = parseEuros(form.priceEuros);
    const disc = parseEuros(rawDisc);
    const nextSale =
      form.discountMode === 'PERCENT'
        ? Math.max(0, base * (1 - Math.min(100, disc) / 100))
        : Math.max(0, base - disc);
    setForm({
      ...form,
      discountValue: rawDisc,
      salePriceEuros: fmtEurosInput(nextSale),
    });
  };

  const handleSalePriceChange = (rawSale: string) => {
    const base = parseEuros(form.priceEuros);
    const sale = parseEuros(rawSale);
    const diffEuros = Math.max(0, base - sale);
    const nextDisc =
      form.discountMode === 'PERCENT'
        ? base > 0
          ? Math.round((diffEuros / base) * 100)
          : 0
        : diffEuros;
    setForm({
      ...form,
      salePriceEuros: rawSale,
      discountValue: fmtEurosInput(nextDisc),
    });
  };

  const addVariantRow = (presetType: 'Taille' | 'Couleur') => {
    setVariants((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        optionType: presetType,
        optionValue: presetType === 'Couleur' ? '' : '',
        colorHex: presetType === 'Couleur' ? '#BC916A' : '',
        sku: '',
        priceEuros: form.priceEuros || '15.90',
        salePriceEuros: form.isOnSale ? form.salePriceEuros : '',
        volumeMl: presetType === 'Taille' ? form.volumeMl || '200' : '',
        stock: '10',
        imageUrl: '',
        isActive: true,
      },
    ]);
  };

  const updateVariantRow = (key: string, patch: Partial<VariantFormRow>) => {
    setVariants((prev) => prev.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  };

  const removeVariantRow = (key: string) => {
    setVariants((prev) => prev.filter((v) => v.key !== key));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const rangeObj = (rangesQuery.data ?? []).find((r) => r.slug === form.rangeSlug);
    if (!rangeObj?.id) {
      toast.error('Gamme introuvable. Veuillez patienter ou recharger la page.');
      return;
    }

    const validVariants = variants.filter((v) => v.optionValue.trim().length > 0);
    if (variants.length > 0 && validVariants.length !== variants.length) {
      toast.error('Veuillez renseigner une valeur pour chaque variante (ex: 100 ml, Vanille, Rose).');
      return;
    }

    setSaving(true);
    try {
      const priceCents = Math.round(parseEuros(form.priceEuros) * 100);
      const rawSaleCents =
        form.isOnSale && form.salePriceEuros.trim() !== ''
          ? Math.round(parseEuros(form.salePriceEuros) * 100)
          : null;
      const salePriceCents =
        rawSaleCents !== null && rawSaleCents < priceCents ? rawSaleCents : null;

      const needIds = needsQuery.data
        ? selectedNeeds
            .map((slug) => needsQuery.data.find((n) => n.slug === slug)?.id)
            .filter((id): id is string => Boolean(id))
        : undefined;

      const variantsPayload = validVariants.map((v, idx) => {
        const vp = Math.round(parseEuros(v.priceEuros) * 100);
        const vs =
          v.salePriceEuros.trim() !== '' ? Math.round(parseEuros(v.salePriceEuros) * 100) : null;
        return {
          ...(v.id ? { id: v.id } : {}),
          optionType: v.optionType.trim() || 'Option',
          optionValue: v.optionValue.trim(),
          name: `${v.optionType.trim() || 'Option'} : ${v.optionValue.trim()}`,
          colorHex: v.colorHex.trim() || null,
          sku: v.sku.trim() || null,
          priceCents: vp,
          salePriceCents: vs !== null && vs < vp ? vs : null,
          volumeMl: v.volumeMl.trim() ? Math.max(1, parseInt(v.volumeMl, 10) || 1) : null,
          stock: Math.max(0, parseInt(v.stock, 10) || 0),
          imageUrl: v.imageUrl.trim() || null,
          isActive: v.isActive,
          position: idx,
        };
      });

      const payload = {
        name: form.name.trim(),
        slug:
          form.slug.trim() ||
          form.name
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, ''),
        rangeId: rangeObj.id,
        subtitle: form.subtitle.trim(),
        labelTagline: form.labelTagline.trim(),
        labelTarget: form.labelTarget.trim(),
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        benefits: form.benefitsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        usage: form.usage.trim(),
        priceCents: Number.isFinite(priceCents) ? priceCents : 1590,
        salePriceCents,
        showUnitPrice: form.showUnitPrice,
        variants: variantsPayload,
        volumeMl: parseInt(form.volumeMl, 10) || 200,
        stock: parseInt(form.stock, 10) || 0,
        lowStockThreshold:
          form.lowStockThreshold.trim() === ''
            ? null
            : Math.max(0, parseInt(form.lowStockThreshold, 10) || 0),
        isComingSoon: form.isComingSoon,
        isBestSeller: form.isBestSeller,
        isActive: form.isActive,
        ...(editing ? { notifyRestockSubscribers: form.notifyRestockSubscribers } : {}),
        ...(needIds !== undefined ? { needIds } : {}),
      };

      if (editing) {
        const res = await apiClient.patch<{ notifiedCount?: number }>(
          `/api/admin/products/${editing.id}`,
          payload,
        );
        if ((res?.notifiedCount ?? 0) > 0) {
          toast.success(
            `Produit mis à jour — ${res.notifiedCount} client(s) prévenu(s) par e-mail.`,
          );
        } else {
          toast.success('Produit mis à jour.');
        }
      } else {
        await apiClient.post('/api/admin/products', payload);
        toast.success('Produit créé.');
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-restock-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-products'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-facets'] }),
      ]);
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: AdminProduct) => {
    if (!window.confirm(`Supprimer le produit « ${p.name} » ?`)) return;
    try {
      await apiClient.delete(`/api/admin/products/${p.id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success('Produit supprimé.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editing || !e.target.files?.[0]) return;
    const fd = new FormData();
    fd.append('file', e.target.files[0]);
    setUploadingImage(true);
    try {
      await apiClient.upload(`/api/admin/products/${editing.id}/images`, fd);
      const updatedList = await apiClient.get<AdminProduct[]>('/api/admin/products');
      queryClient.setQueryData(['admin-products'], updatedList);
      const refreshed = updatedList.find((x) => x.id === editing.id);
      if (refreshed) setEditing(refreshed);
      toast.success('Image ajoutée.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de l’envoi.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!editing) return;
    try {
      await apiClient.delete(`/api/admin/products/${editing.id}/images/${imageId}`);
      const updatedList = await apiClient.get<AdminProduct[]>('/api/admin/products');
      queryClient.setQueryData(['admin-products'], updatedList);
      const refreshed = updatedList.find((x) => x.id === editing.id);
      if (refreshed) setEditing(refreshed);
      toast.success('Image supprimée.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const products = productsQuery.data ?? [];
  const previewBaseCents = Math.round(parseEuros(form.priceEuros) * 100);
  const previewSaleCents =
    form.isOnSale && form.salePriceEuros.trim() !== ''
      ? Math.round(parseEuros(form.salePriceEuros) * 100)
      : previewBaseCents;
  const previewEffectiveCents =
    previewSaleCents < previewBaseCents ? previewSaleCents : previewBaseCents;
  const previewVol = Math.max(1, parseInt(form.volumeMl, 10) || 200);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">Produits</h1>
            <p className="text-sm text-brown/75">
              Gérez le catalogue, les prix promotionnels, les variantes, les stocks et les photos.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Nouveau produit</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border/80 bg-offwhite shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
              <tr>
                <th className="px-4 py-3">Produit</th>
                <th className="px-4 py-3">Gamme</th>
                <th className="px-4 py-3">Prix</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-cream/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.imageUrl || p.images?.[0]?.url || '/images/karite-bowl-banner.png'}
                        alt={p.name}
                        className="h-11 w-11 rounded-lg border border-border object-contain p-0.5"
                      />
                      <div>
                        <p className="font-semibold text-brown">{p.name}</p>
                        <p className="text-xs text-brown/60">{p.slug}</p>
                        {(p.variants?.length ?? 0) > 0 && (
                          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-beige px-2 py-0.5 text-[10px] font-medium text-brown">
                            <Layers className="h-3 w-3" strokeWidth={1.5} />
                            {p.variants!.length} variante{p.variants!.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-brown/85">{p.range?.name}</td>
                  <td className="px-4 py-3">
                    {p.isOnSale && p.salePriceCents !== null && p.salePriceCents !== undefined ? (
                      <div className="flex flex-col leading-tight">
                        <span className="text-xs text-cocoa line-through">
                          {formatPrice(p.priceCents)}
                        </span>
                        <span className="font-semibold text-green-dark">
                          {formatPrice(p.salePriceCents)}
                        </span>
                        <span className="mt-0.5 inline-block w-fit rounded-full bg-cocoa/15 px-1.5 py-0.5 text-[10px] font-semibold text-cocoa">
                          En promo
                        </span>
                      </div>
                    ) : (
                      <span className="font-semibold text-brown">
                        {formatPrice(p.priceCents)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const threshold = p.lowStockThreshold ?? 5;
                      const isLow = !p.isComingSoon && p.stock <= threshold;
                      const isCustom =
                        p.customLowStockThreshold !== null &&
                        p.customLowStockThreshold !== undefined;
                      return (
                        <div className="space-y-0.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isLow
                                ? 'bg-pink-range text-red-800'
                                : 'bg-green-pale text-green-dark'
                            }`}
                          >
                            {p.stock}
                          </span>
                          <p className="text-[11px] text-cocoa">
                            Seuil : {threshold}
                            {isCustom ? ' (perso)' : ''}
                          </p>
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          p.isActive !== false
                            ? 'bg-green-pale text-green-dark'
                            : 'bg-beige text-brown/70'
                        }`}
                      >
                        {p.isActive !== false ? 'Actif' : 'Masqué'}
                      </span>
                      {p.isComingSoon && (
                        <span className="rounded-full border border-caramel/50 bg-beige px-2.5 py-0.5 text-xs font-medium text-brown">
                          Bientôt dispo
                        </span>
                      )}
                      {!p.isComingSoon && p.stock <= 0 && (
                        <span className="rounded-full bg-pink-range px-2.5 py-0.5 text-xs font-medium text-red-800">
                          Rupture
                        </span>
                      )}
                      {(p.pendingRestockCount ?? 0) > 0 && (
                        <Link
                          href="/admin/demandes-stock"
                          className="inline-flex items-center gap-1 rounded-full bg-yellow-range px-2.5 py-0.5 text-xs font-semibold text-brown hover:underline"
                        >
                          <Bell className="h-3 w-3" strokeWidth={1.5} />
                          <span>
                            {p.pendingRestockCount} demande{p.pendingRestockCount! > 1 ? 's' : ''}
                          </span>
                        </Link>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="rounded-lg border border-border p-1.5 text-brown hover:bg-beige"
                        title="Modifier"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="rounded-lg border border-border p-1.5 text-red-700 hover:bg-pink-range"
                        title="Supprimer"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? `Modifier ${editing.name}` : 'Nouveau produit'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-border bg-offwhite p-6 shadow-sm sm:p-8">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="font-serif text-2xl font-semibold text-brown">
                {editing ? `Modifier : ${editing.name}` : 'Nouveau produit'}
              </h2>
              <button
                type="button"
                aria-label="Fermer la fenêtre produit"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-5">
              {/* General Info */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-brown">Nom *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Slug</label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="auto-généré si vide"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Gamme *</label>
                  <select
                    value={form.rangeSlug}
                    onChange={(e) => setForm({ ...form, rangeSlug: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  >
                    {(
                      rangesQuery.data ?? [
                        { slug: 'corps', name: 'Gamme Corps' },
                        { slug: 'cheveux', name: 'Gamme Cheveux' },
                        { slug: 'pure', name: 'Gamme Pure' },
                      ]
                    ).map((r) => (
                      <option key={r.slug} value={r.slug}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Sous-titre *</label>
                  <input
                    type="text"
                    required
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>

              {/* Prix & Promotion Card (Wix-inspired) */}
              <section className="space-y-4 rounded-2xl border border-border bg-cream/60 p-5">
                <h3 className="font-serif text-xl font-semibold text-brown">Prix</h3>

                <div className="max-w-xs">
                  <label className="block text-xs font-semibold text-brown">Prix *</label>
                  <div className="relative mt-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-cocoa">
                      €
                    </span>
                    <input
                      type="text"
                      required
                      value={form.priceEuros}
                      onChange={(e) => handleBasePriceChange(e.target.value)}
                      className="w-full rounded-xl border border-border bg-white py-2 pl-8 pr-3 text-sm text-brown focus:border-green focus:outline-none"
                    />
                  </div>
                </div>

                {/* En promotion switch */}
                <div className="space-y-3">
                  <label className="inline-flex cursor-pointer items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.isOnSale}
                      onClick={() => handleToggleSale(!form.isOnSale)}
                      className={cn(
                        'relative inline-flex h-6 w-11 items-center rounded-full transition',
                        form.isOnSale ? 'bg-green' : 'bg-border',
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block h-4 w-4 transform rounded-full bg-white shadow transition',
                          form.isOnSale ? 'translate-x-6' : 'translate-x-1',
                        )}
                      />
                    </button>
                    <span className="text-sm font-medium text-brown">En promotion</span>
                  </label>

                  {form.isOnSale && (
                    <div className="grid gap-4 pt-1 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-brown">
                          Réduction
                        </label>
                        <div className="mt-1 flex overflow-hidden rounded-xl border border-border bg-white">
                          <input
                            type="text"
                            value={form.discountValue}
                            onChange={(e) => handleDiscountValueChange(e.target.value)}
                            placeholder="0"
                            className="min-w-0 flex-1 px-3 py-2 text-sm text-brown focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleDiscountModeChange('PERCENT')}
                            className={cn(
                              'px-3 text-xs font-semibold transition',
                              form.discountMode === 'PERCENT'
                                ? 'bg-green text-white'
                                : 'bg-cream text-brown hover:bg-beige',
                            )}
                          >
                            %
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDiscountModeChange('FIXED')}
                            className={cn(
                              'px-3 text-xs font-semibold transition',
                              form.discountMode === 'FIXED'
                                ? 'bg-green text-white'
                                : 'bg-cream text-brown hover:bg-beige',
                            )}
                          >
                            €
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-brown">
                          Prix promotionnel
                        </label>
                        <div className="relative mt-1">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-cocoa">
                            €
                          </span>
                          <input
                            type="text"
                            value={form.salePriceEuros}
                            onChange={(e) => handleSalePriceChange(e.target.value)}
                            placeholder="0.00"
                            className="w-full rounded-xl border border-border bg-white py-2 pl-8 pr-3 text-sm text-brown focus:border-green focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Afficher le prix unitaire switch */}
                <div className="space-y-1">
                  <label className="inline-flex cursor-pointer items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.showUnitPrice}
                      onClick={() => setForm({ ...form, showUnitPrice: !form.showUnitPrice })}
                      className={cn(
                        'relative inline-flex h-6 w-11 items-center rounded-full transition',
                        form.showUnitPrice ? 'bg-green' : 'bg-border',
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block h-4 w-4 transform rounded-full bg-white shadow transition',
                          form.showUnitPrice ? 'translate-x-6' : 'translate-x-1',
                        )}
                      />
                    </button>
                    <span className="text-sm font-medium text-brown">
                      Afficher le prix unitaire
                    </span>
                  </label>
                  {form.showUnitPrice && previewEffectiveCents > 0 && (
                    <p className="pl-14 text-xs text-cocoa">
                      Aperçu boutique :{' '}
                      <strong>
                        {formatPrice(Math.round((previewEffectiveCents / previewVol) * 100))} / 100 ml
                      </strong>{' '}
                      ({formatPrice(Math.round((previewEffectiveCents / previewVol) * 1000))} / L)
                    </p>
                  )}
                </div>
              </section>

              {/* Volume, Stock & Alert threshold */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-brown">Volume (ml)</label>
                  <input
                    type="number"
                    min={1}
                    value={form.volumeMl}
                    onChange={(e) => setForm({ ...form, volumeMl: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Stock {variants.length > 0 ? '(sync auto)' : ''}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={variants.length > 0}
                    value={
                      variants.length > 0
                        ? String(
                            variants
                              .filter((v) => v.isActive)
                              .reduce((s, v) => s + (parseInt(v.stock, 10) || 0), 0),
                          )
                        : form.stock
                    }
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown disabled:bg-cream"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Seuil d’alerte</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Défaut"
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>

              {/* Variants Section */}
              <section className="space-y-3 rounded-2xl border border-border bg-cream/40 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-serif text-lg font-semibold text-brown">
                      <Layers className="h-4 w-4 text-green" strokeWidth={1.5} />
                      <span>Variantes du produit (couleurs, tailles, formats...)</span>
                    </h3>
                    <p className="text-[11px] text-cocoa">
                      Chaque variante possède son propre prix, prix promo, contenance et stock.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => addVariantRow('Taille')}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-offwhite px-3 py-1.5 text-xs font-medium text-brown hover:bg-beige"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Taille / Format</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addVariantRow('Couleur')}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-offwhite px-3 py-1.5 text-xs font-medium text-brown hover:bg-beige"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Couleur</span>
                    </button>
                  </div>
                </div>

                <datalist id="variant-option-types">
                  <option value="Taille" />
                  <option value="Couleur" />
                  <option value="Contenance" />
                  <option value="Parfum" />
                </datalist>

                {variants.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border bg-offwhite/60 px-4 py-3 text-xs text-cocoa">
                    Aucune variante configurée (le produit est vendu en format unique).
                  </p>
                ) : (
                  <div className="space-y-3">
                    {variants.map((v) => {
                      const isColor =
                        v.optionType.toLowerCase().includes('couleur') || Boolean(v.colorHex);
                      return (
                        <div
                          key={v.key}
                          className="rounded-xl border border-border bg-offwhite p-3.5 shadow-sm"
                        >
                          <div className="grid gap-2.5 sm:grid-cols-12">
                            <div className="sm:col-span-2">
                              <label className="text-[10px] font-semibold uppercase text-cocoa">
                                Option
                              </label>
                              <input
                                type="text"
                                list="variant-option-types"
                                value={v.optionType}
                                onChange={(e) =>
                                  updateVariantRow(v.key, { optionType: e.target.value })
                                }
                                placeholder="Taille"
                                className="mt-0.5 w-full rounded-lg border border-border px-2.5 py-1.5 text-xs text-brown"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="text-[10px] font-semibold uppercase text-cocoa">
                                Valeur *
                              </label>
                              <div className="mt-0.5 flex items-center gap-1.5">
                                {isColor && (
                                  <input
                                    type="color"
                                    value={v.colorHex || '#BC916A'}
                                    onChange={(e) =>
                                      updateVariantRow(v.key, { colorHex: e.target.value })
                                    }
                                    className="h-8 w-8 shrink-0 cursor-pointer rounded border border-border p-0.5"
                                  />
                                )}
                                <input
                                  type="text"
                                  required
                                  value={v.optionValue}
                                  onChange={(e) =>
                                    updateVariantRow(v.key, { optionValue: e.target.value })
                                  }
                                  placeholder={isColor ? 'Doré, Rose...' : '100 ml, 200 ml...'}
                                  className="min-w-0 flex-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-brown"
                                />
                              </div>
                            </div>
                            <div className="sm:col-span-2">
                              <label className="text-[10px] font-semibold uppercase text-cocoa">
                                Prix (€)
                              </label>
                              <input
                                type="text"
                                required
                                value={v.priceEuros}
                                onChange={(e) =>
                                  updateVariantRow(v.key, { priceEuros: e.target.value })
                                }
                                className="mt-0.5 w-full rounded-lg border border-border px-2.5 py-1.5 text-xs text-brown"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="text-[10px] font-semibold uppercase text-cocoa">
                                Promo (€)
                              </label>
                              <input
                                type="text"
                                value={v.salePriceEuros}
                                onChange={(e) =>
                                  updateVariantRow(v.key, { salePriceEuros: e.target.value })
                                }
                                placeholder="Optionnel"
                                className="mt-0.5 w-full rounded-lg border border-border px-2.5 py-1.5 text-xs text-brown"
                              />
                            </div>
                            <div className="sm:col-span-1">
                              <label className="text-[10px] font-semibold uppercase text-cocoa">
                                Stock
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={v.stock}
                                onChange={(e) =>
                                  updateVariantRow(v.key, { stock: e.target.value })
                                }
                                className="mt-0.5 w-full rounded-lg border border-border px-2 py-1.5 text-xs text-brown"
                              />
                            </div>
                            <div className="sm:col-span-1">
                              <label className="text-[10px] font-semibold uppercase text-cocoa">
                                ml
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={v.volumeMl}
                                onChange={(e) =>
                                  updateVariantRow(v.key, { volumeMl: e.target.value })
                                }
                                placeholder={form.volumeMl}
                                className="mt-0.5 w-full rounded-lg border border-border px-2 py-1.5 text-xs text-brown"
                              />
                            </div>
                            <div className="flex items-end justify-end sm:col-span-1">
                              <button
                                type="button"
                                onClick={() => removeVariantRow(v.key)}
                                className="rounded-lg border border-border p-1.5 text-red-700 hover:bg-pink-range"
                                title="Retirer la variante"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-cocoa">
                            <input
                              type="text"
                              value={v.sku}
                              onChange={(e) => updateVariantRow(v.key, { sku: e.target.value })}
                              placeholder="Référence / SKU (optionnel)"
                              className="w-44 rounded-lg border border-border/80 px-2 py-1 text-[11px] text-brown"
                            />
                            <label className="flex items-center gap-1.5 text-xs text-brown">
                              <input
                                type="checkbox"
                                checked={v.isActive}
                                onChange={(e) =>
                                  updateVariantRow(v.key, { isActive: e.target.checked })
                                }
                                className="h-3.5 w-3.5 accent-green"
                              />
                              <span>Active</span>
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {(needsQuery.data?.length ?? 0) > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-brown">Besoins</label>
                  <div className="mt-1.5 flex flex-wrap gap-3">
                    {needsQuery.data!.map((n) => (
                      <label key={n.slug} className="flex items-center gap-1.5 text-xs text-brown">
                        <input
                          type="checkbox"
                          checked={selectedNeeds.includes(n.slug)}
                          onChange={() =>
                            setSelectedNeeds((prev) =>
                              prev.includes(n.slug)
                                ? prev.filter((x) => x !== n.slug)
                                : [...prev, n.slug],
                            )
                          }
                          className="accent-green"
                        />
                        <span>{n.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-brown">Description courte</label>
                <input
                  type="text"
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-brown">
                  Description complète *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Bienfaits (1 par ligne)
                  </label>
                  <textarea
                    rows={3}
                    value={form.benefitsText}
                    onChange={(e) => setForm({ ...form, benefitsText: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Mode d’emploi</label>
                  <textarea
                    rows={3}
                    value={form.usage}
                    onChange={(e) => setForm({ ...form, usage: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex items-center gap-2 text-sm text-brown">
                  <input
                    type="checkbox"
                    checked={form.isBestSeller}
                    onChange={(e) => setForm({ ...form, isBestSeller: e.target.checked })}
                    className="h-4 w-4 accent-green"
                  />
                  <span>Best-Seller</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-brown">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 accent-green"
                  />
                  <span>Produit actif (visible en boutique)</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-brown">
                  <input
                    type="checkbox"
                    checked={form.isComingSoon}
                    onChange={(e) => setForm({ ...form, isComingSoon: e.target.checked })}
                    className="h-4 w-4 accent-green"
                  />
                  <span>Bientôt disponible (non commandable)</span>
                </label>
              </div>

              {editing &&
                (editing.isComingSoon || editing.stock <= 0) &&
                (editing.pendingRestockCount ?? 0) > 0 && (
                  <label className="flex items-center gap-2 rounded-xl border border-sage/60 bg-green-pale/60 px-4 py-2.5 text-sm text-green-dark">
                    <input
                      type="checkbox"
                      checked={form.notifyRestockSubscribers}
                      onChange={(e) =>
                        setForm({ ...form, notifyRestockSubscribers: e.target.checked })
                      }
                      className="h-4 w-4 accent-green"
                    />
                    <span>
                      Prévenir automatiquement les {editing.pendingRestockCount} client(s)
                      inscrit(s) si le produit redevient disponible
                    </span>
                  </label>
                )}

              {editing && (
                <div className="border-t border-border pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-brown">
                      Images ({editing.images?.length ?? 0})
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-beige px-3.5 py-1.5 text-xs font-medium text-brown hover:bg-border/60">
                      <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{uploadingImage ? 'Envoi...' : 'Ajouter une image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadImage}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-3">
                    {(editing.images ?? []).map((img) => (
                      <div key={img.id} className="relative h-20 w-20 rounded-xl border border-border p-1">
                        <img
                          src={img.url}
                          alt={img.alt}
                          className="h-full w-full rounded-lg object-cover"
                        />
                        <button
                          type="button"
                          aria-label={`Supprimer l'image ${img.alt || ''}`.trim()}
                          onClick={() => handleDeleteImage(img.id)}
                          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white shadow-sm"
                        >
                          <X className="h-3 w-3" strokeWidth={1.5} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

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
