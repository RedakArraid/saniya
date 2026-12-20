'use client';

import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Save } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import type { ProductDetail, PublicSettings } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

type AdminProduct = ProductDetail & { isActive: boolean };

export default function AdminReglagesPage() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiClient.get<PublicSettings>('/api/admin/settings'),
  });
  const productsQuery = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => apiClient.get<AdminProduct[]>('/api/admin/products'),
  });

  const [freeShippingEuros, setFreeShippingEuros] = useState('59.00');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactHours, setContactHours] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [bannerLeftText, setBannerLeftText] = useState('');
  const [bannerRightText, setBannerRightText] = useState('');
  const [instagram, setInstagram] = useState('');
  const [tiktok, setTiktok] = useState('');
  const [facebook, setFacebook] = useState('');
  const [youtube, setYoutube] = useState('');
  const [saving, setSaving] = useState(false);

  const [productThresholds, setProductThresholds] = useState<Record<string, string>>({});
  const [savingThresholds, setSavingThresholds] = useState(false);

  useEffect(() => {
    const s = settingsQuery.data;
    if (!s) return;
    setFreeShippingEuros((s.freeShippingThresholdCents / 100).toFixed(2));
    setLowStockThreshold(String(s.lowStockThreshold ?? 5));
    setContactEmail(s.contactEmail || '');
    setContactPhone(s.contactPhone || '');
    setContactHours(s.contactHours || '');
    setContactAddress(s.contactAddress || '');
    setBannerLeftText(s.bannerLeftText || '');
    setBannerRightText(s.bannerRightText || '');
    setInstagram(s.socialLinks?.instagram || '');
    setTiktok(s.socialLinks?.tiktok || '');
    setFacebook(s.socialLinks?.facebook || '');
    setYoutube(s.socialLinks?.youtube || '');
  }, [settingsQuery.data]);

  useEffect(() => {
    const list = productsQuery.data;
    if (!list) return;
    const next: Record<string, string> = {};
    for (const p of list) {
      next[p.id] =
        p.customLowStockThreshold !== null && p.customLowStockThreshold !== undefined
          ? String(p.customLowStockThreshold)
          : '';
    }
    setProductThresholds(next);
  }, [productsQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedThreshold = Math.max(0, parseInt(lowStockThreshold, 10) || 0);
      await apiClient.patch('/api/admin/settings', {
        freeShippingThresholdCents: Math.round(
          (parseFloat(freeShippingEuros.replace(',', '.')) || 59) * 100,
        ),
        lowStockThreshold: parsedThreshold,
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        contactHours: contactHours.trim(),
        contactAddress: contactAddress.trim(),
        bannerLeftText: bannerLeftText.trim(),
        bannerRightText: bannerRightText.trim(),
        socialLinks: {
          instagram: instagram.trim(),
          tiktok: tiktok.trim(),
          facebook: facebook.trim(),
          youtube: youtube.trim(),
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
        queryClient.invalidateQueries({ queryKey: ['public-settings'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-restock-requests'] }),
      ]);
      toast.success('Réglages enregistrés.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveThresholds = async () => {
    const list = productsQuery.data ?? [];
    const changed = list.filter((p) => {
      const initial =
        p.customLowStockThreshold !== null && p.customLowStockThreshold !== undefined
          ? String(p.customLowStockThreshold)
          : '';
      const current = (productThresholds[p.id] ?? '').trim();
      return current !== initial;
    });

    if (changed.length === 0) {
      toast.info('Aucun seuil produit modifié.');
      return;
    }

    setSavingThresholds(true);
    try {
      for (const p of changed) {
        const raw = (productThresholds[p.id] ?? '').trim();
        await apiClient.patch(`/api/admin/products/${p.id}`, {
          lowStockThreshold: raw === '' ? null : Math.max(0, parseInt(raw, 10) || 0),
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-restock-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-products'] }),
      ]);
      toast.success(`${changed.length} seuil(s) produit mis à jour.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
    } finally {
      setSavingThresholds(false);
    }
  };

  const defaultThreshold = settingsQuery.data?.lowStockThreshold ?? 5;
  const products = productsQuery.data ?? [];

  return (
    <AdminShell>
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-brown">Réglages boutique</h1>
          <p className="text-sm text-brown/75">
            Personnalisez les seuils de livraison et d’alerte stock, le bandeau supérieur et vos coordonnées.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-brown">
                Seuil livraison offerte (€)
              </label>
              <input
                type="text"
                value={freeShippingEuros}
                onChange={(e) => setFreeShippingEuros(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">
                Seuil d’alerte stock par défaut
              </label>
              <input
                type="number"
                min={0}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
              <p className="mt-1 text-[11px] text-cocoa">
                Appliqué à tous les produits sans seuil personnalisé ci-dessous.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-brown">
                Bandeau haut — Gauche
              </label>
              <input
                type="text"
                value={bannerLeftText}
                onChange={(e) => setBannerLeftText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">
                Bandeau haut — Droite
              </label>
              <input
                type="text"
                value={bannerRightText}
                onChange={(e) => setBannerRightText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-brown">E-mail contact</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">Téléphone</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">Horaires</label>
              <input
                type="text"
                value={contactHours}
                onChange={(e) => setContactHours(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">Adresse</label>
              <textarea
                rows={2}
                value={contactAddress}
                onChange={(e) => setContactAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-brown">Instagram URL</label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">TikTok URL</label>
              <input
                type="text"
                value={tiktok}
                onChange={(e) => setTiktok(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">Facebook URL</label>
              <input
                type="text"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brown">YouTube URL</label>
              <input
                type="text"
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
          >
            <Save className="h-4 w-4" strokeWidth={1.5} />
            <span>{saving ? 'Enregistrement...' : 'Enregistrer les réglages'}</span>
          </button>
        </form>

        {/* Per-product stock alert thresholds */}
        <section className="space-y-4 rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-brown">
                <Bell className="h-5 w-5 text-green" strokeWidth={1.5} />
                <span>Seuils d’alerte par produit</span>
              </h2>
              <p className="mt-0.5 text-xs text-cocoa">
                Laissez vide pour utiliser le seuil par défaut ({defaultThreshold}).
              </p>
            </div>
            <button
              type="button"
              disabled={savingThresholds || products.length === 0}
              onClick={handleSaveThresholds}
              className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
            >
              <Save className="h-4 w-4" strokeWidth={1.5} />
              <span>{savingThresholds ? 'Enregistrement...' : 'Enregistrer les seuils'}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
                <tr>
                  <th className="px-3 py-2.5">Produit</th>
                  <th className="px-3 py-2.5">Stock actuel</th>
                  <th className="px-3 py-2.5">Statut</th>
                  <th className="px-3 py-2.5 text-right">Seuil d’alerte</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {products.map((p) => {
                  const rawVal = productThresholds[p.id] ?? '';
                  const effective =
                    rawVal.trim() === ''
                      ? defaultThreshold
                      : Math.max(0, parseInt(rawVal, 10) || 0);
                  const isLow = !p.isComingSoon && p.stock <= effective;
                  return (
                    <tr key={p.id} className="hover:bg-cream/30">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.imageUrl || '/images/karite-bowl-banner.png'}
                            alt={p.name}
                            className="h-9 w-9 rounded-lg border border-border object-contain p-0.5"
                          />
                          <span className="font-medium text-brown">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isLow
                              ? 'bg-pink-range text-red-800'
                              : 'bg-green-pale text-green-dark'
                          }`}
                        >
                          {p.stock}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        {p.isComingSoon ? (
                          <span className="rounded-full border border-caramel/50 bg-beige px-2.5 py-0.5 font-medium text-brown">
                            Bientôt dispo
                          </span>
                        ) : p.stock <= 0 ? (
                          <span className="rounded-full bg-pink-range px-2.5 py-0.5 font-medium text-red-800">
                            Rupture
                          </span>
                        ) : (
                          <span className="rounded-full bg-green-pale px-2.5 py-0.5 font-medium text-green-dark">
                            En stock
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          placeholder={`Défaut (${defaultThreshold})`}
                          value={rawVal}
                          onChange={(e) =>
                            setProductThresholds((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                          className="w-28 rounded-lg border border-border bg-white px-2.5 py-1.5 text-right text-sm text-brown focus:border-green focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
