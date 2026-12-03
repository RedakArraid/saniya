'use client';

import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import type { PublicSettings } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminReglagesPage() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiClient.get<PublicSettings>('/api/admin/settings'),
  });

  const [freeShippingEuros, setFreeShippingEuros] = useState('59.00');
  const [codFeeEuros, setCodFeeEuros] = useState('1.90');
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

  useEffect(() => {
    const s = settingsQuery.data;
    if (!s) return;
    setFreeShippingEuros((s.freeShippingThresholdCents / 100).toFixed(2));
    setCodFeeEuros((s.codFeeCents / 100).toFixed(2));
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.patch('/api/admin/settings', {
        freeShippingThresholdCents: Math.round(
          (parseFloat(freeShippingEuros.replace(',', '.')) || 59) * 100,
        ),
        codFeeCents: Math.round((parseFloat(codFeeEuros.replace(',', '.')) || 1.9) * 100),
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
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      await queryClient.invalidateQueries({ queryKey: ['public-settings'] });
      toast.success('Réglages enregistrés.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-brown">Réglages boutique</h1>
          <p className="text-sm text-brown/75">
            Personnalisez les seuils de livraison, le bandeau supérieur et vos coordonnées.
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
                Frais paiement à la livraison (€)
              </label>
              <input
                type="text"
                value={codFeeEuros}
                onChange={(e) => setCodFeeEuros(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
              />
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
      </div>
    </AdminShell>
  );
}
