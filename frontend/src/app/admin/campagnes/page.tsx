'use client';

import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Mail,
  Megaphone,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { formatDate, formatPrice } from '@/lib/format';
import type {
  AdminCampaignsResponse,
  CampaignAudience,
  MarketingCampaign,
  PromoCodeAdmin,
} from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

const AUDIENCE_LABELS: Record<CampaignAudience, string> = {
  ALL: 'Tous (newsletter + clients)',
  NEWSLETTER: 'Abonnés newsletter',
  CUSTOMERS: 'Clients inscrits',
};

function promoLabel(p?: PromoCodeAdmin | null): string | null {
  if (!p) return null;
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
      return null;
  }
}

export default function AdminCampagnesPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingCampaign | null>(null);

  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [headline, setHeadline] = useState('');
  const [body, setBody] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Découvrir la boutique');
  const [ctaUrl, setCtaUrl] = useState('/boutique');
  const [promoCode, setPromoCode] = useState('');
  const [audience, setAudience] = useState<CampaignAudience>('ALL');
  const [saving, setSaving] = useState(false);

  const [testEmail, setTestEmail] = useState('');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const campaignsQuery = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: () => apiClient.get<AdminCampaignsResponse>('/api/admin/campaigns'),
  });

  const promosQuery = useQuery({
    queryKey: ['admin-promos'],
    queryFn: () => apiClient.get<PromoCodeAdmin[]>('/api/admin/promos'),
  });

  const selectedPromo = useMemo(() => {
    if (!promoCode) return null;
    return (promosQuery.data ?? []).find((p) => p.code === promoCode) ?? null;
  }, [promoCode, promosQuery.data]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSubject('');
    setHeadline('');
    setBody('');
    setCtaLabel('Découvrir la boutique');
    setCtaUrl('/boutique');
    setPromoCode('');
    setAudience('ALL');
    setModalOpen(true);
  };

  const openEdit = (c: MarketingCampaign) => {
    setEditing(c);
    setName(c.name);
    setSubject(c.subject);
    setHeadline(c.headline);
    setBody(c.body);
    setCtaLabel(c.ctaLabel || 'Découvrir la boutique');
    setCtaUrl(c.ctaUrl || '/boutique');
    setPromoCode(c.promoCode || '');
    setAudience(c.audience);
    setModalOpen(true);
  };

  const openDuplicate = (c: MarketingCampaign) => {
    setEditing(null);
    setName(`${c.name} (copie)`);
    setSubject(c.subject);
    setHeadline(c.headline);
    setBody(c.body);
    setCtaLabel(c.ctaLabel || 'Découvrir la boutique');
    setCtaUrl(c.ctaUrl || '/boutique');
    setPromoCode(c.promoCode || '');
    setAudience(c.audience);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        subject: subject.trim(),
        headline: headline.trim(),
        body: body.trim(),
        ctaLabel: ctaLabel.trim() || 'Découvrir la boutique',
        ctaUrl: ctaUrl.trim() || '/boutique',
        promoCode: promoCode || null,
        audience,
      };
      if (editing) {
        await apiClient.patch(`/api/admin/campaigns/${editing.id}`, payload);
        toast.success('Campagne mise à jour.');
      } else {
        await apiClient.post('/api/admin/campaigns', payload);
        toast.success('Brouillon de campagne créé.');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] });
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (campaignId: string) => {
    const email = testEmail.trim();
    if (!email) {
      toast.error('Saisissez une adresse e-mail de test.');
      return;
    }
    setTestingId(campaignId);
    try {
      await apiClient.post(`/api/admin/campaigns/${campaignId}/test`, { email });
      toast.success(`E-mail de test envoyé à ${email}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Échec de l'envoi de test.");
    } finally {
      setTestingId(null);
    }
  };

  const handleSend = async (c: MarketingCampaign) => {
    const stats = campaignsQuery.data?.audienceStats;
    const count =
      c.audience === 'NEWSLETTER'
        ? stats?.newsletterCount ?? 0
        : c.audience === 'CUSTOMERS'
          ? stats?.customersCount ?? 0
          : stats?.totalUniqueCount ?? 0;

    if (
      !window.confirm(
        `Envoyer définitivement la campagne « ${c.name} » à ${count} destinataire(s) (${AUDIENCE_LABELS[c.audience]}) ?`,
      )
    ) {
      return;
    }
    setSendingId(c.id);
    try {
      const res = await apiClient.post<{ ok: boolean; sentCount: number }>(
        `/api/admin/campaigns/${c.id}/send`,
      );
      toast.success(`Campagne envoyée à ${res.sentCount} destinataire(s) !`);
      await queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'envoi.");
    } finally {
      setSendingId(null);
    }
  };

  const handleDelete = async (c: MarketingCampaign) => {
    if (!window.confirm(`Supprimer la campagne « ${c.name} » ?`)) return;
    try {
      await apiClient.delete(`/api/admin/campaigns/${c.id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] });
      toast.success('Campagne supprimée.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const data = campaignsQuery.data;
  const campaigns = data?.campaigns ?? [];
  const stats = data?.audienceStats;
  const activePromos = (promosQuery.data ?? []).filter((p) => p.isActive);
  const previewParagraphs = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">
              Campagnes marketing
            </h1>
            <p className="text-sm text-cocoa">
              Envoyez vos newsletters et promotions (liées automatiquement à vos coupons) à vos clients et abonnés.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Nouvelle campagne</span>
          </button>
        </div>

        {/* Audience KPIs */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm">
            <div className="flex items-center justify-between text-cocoa">
              <span className="text-xs font-semibold uppercase">Abonnés newsletter</span>
              <Mail className="h-4 w-4 text-green" strokeWidth={1.5} />
            </div>
            <p className="mt-2 text-2xl font-semibold text-brown">
              {stats?.newsletterCount ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm">
            <div className="flex items-center justify-between text-cocoa">
              <span className="text-xs font-semibold uppercase">Clients inscrits</span>
              <Users className="h-4 w-4 text-green" strokeWidth={1.5} />
            </div>
            <p className="mt-2 text-2xl font-semibold text-brown">
              {stats?.customersCount ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm">
            <div className="flex items-center justify-between text-cocoa">
              <span className="text-xs font-semibold uppercase">Audience totale unique</span>
              <Megaphone className="h-4 w-4 text-green" strokeWidth={1.5} />
            </div>
            <p className="mt-2 text-2xl font-semibold text-brown">
              {stats?.totalUniqueCount ?? 0}
            </p>
          </div>
        </div>

        {/* Test email bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/80 bg-beige/50 px-5 py-3.5 text-sm">
          <span className="text-xs font-semibold text-brown">
            Adresse pour les envois de test :
          </span>
          <input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="votre@email.com"
            className="min-w-[220px] flex-1 rounded-xl border border-border bg-offwhite px-3 py-1.5 text-xs text-brown focus:border-green focus:outline-none sm:max-w-xs"
          />
        </div>

        {/* Campaigns table */}
        <div className="overflow-x-auto rounded-2xl border border-border/80 bg-offwhite shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
              <tr>
                <th className="px-4 py-3">Campagne</th>
                <th className="px-4 py-3">Audience</th>
                <th className="px-4 py-3">Coupon lié</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-cocoa">
                    Aucune campagne créée pour le moment.
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-cream/30">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-brown">{c.name}</p>
                      <p className="text-xs text-cocoa">Sujet : {c.subject}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-brown">
                      {AUDIENCE_LABELS[c.audience]}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {c.promoCode ? (
                        <span className="rounded-full bg-green-pale px-2.5 py-0.5 font-semibold text-green-dark">
                          {c.promoCode}
                        </span>
                      ) : (
                        <span className="text-cocoa">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {c.status === 'SENT' ? (
                        <span className="rounded-full bg-green-pale px-2.5 py-0.5 font-medium text-green-dark">
                          Envoyée ({c.sentCount})
                          {c.sentAt ? ` · ${formatDate(c.sentAt)}` : ''}
                        </span>
                      ) : (
                        <span className="rounded-full bg-yellow-range px-2.5 py-0.5 font-medium text-brown">
                          Brouillon
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={testingId === c.id}
                          onClick={() => handleSendTest(c.id)}
                          title="Envoyer un test"
                          className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-brown hover:bg-beige disabled:opacity-50"
                        >
                          {testingId === c.id ? '...' : 'Tester'}
                        </button>
                        {c.status === 'DRAFT' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(c)}
                              title="Modifier"
                              className="rounded-lg border border-border p-1.5 text-brown hover:bg-beige"
                            >
                              <Pencil className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              disabled={sendingId === c.id}
                              onClick={() => handleSend(c)}
                              className="inline-flex items-center gap-1 rounded-lg bg-green px-3 py-1.5 text-xs font-medium text-white hover:bg-green-dark disabled:opacity-60"
                            >
                              <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>{sendingId === c.id ? 'Envoi...' : 'Envoyer'}</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openDuplicate(c)}
                            title="Dupliquer"
                            className="rounded-lg border border-border p-1.5 text-brown hover:bg-beige"
                          >
                            <Copy className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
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

      {/* Editor Modal with Live Preview */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? `Modifier ${editing.name}` : 'Nouvelle campagne'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-border bg-offwhite p-6 shadow-sm sm:p-7">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-serif text-2xl font-semibold text-brown">
                {editing ? `Modifier : ${editing.name}` : 'Nouvelle campagne e-mail'}
              </h2>
              <button
                type="button"
                aria-label="Fermer la fenêtre campagne"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12">
              <form onSubmit={handleSave} className="space-y-4 lg:col-span-6">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-brown">
                      Nom interne *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Offre Noël 2026"
                      className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-brown">
                      Audience *
                    </label>
                    <select
                      value={audience}
                      onChange={(e) => setAudience(e.target.value as CampaignAudience)}
                      className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                    >
                      <option value="ALL">
                        Tous ({stats?.totalUniqueCount ?? 0})
                      </option>
                      <option value="NEWSLETTER">
                        Newsletter ({stats?.newsletterCount ?? 0})
                      </option>
                      <option value="CUSTOMERS">
                        Clients inscrits ({stats?.customersCount ?? 0})
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Sujet de l’e-mail *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Ex: 1 acheté = 1 offert sur toute la boutique ✨"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Titre principal dans l’e-mail *
                  </label>
                  <input
                    type="text"
                    required
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Ex: Offre privilège : 1 chantilly achetée = 1 offerte"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Message *
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Rédigez votre message (1 paragraphe par ligne)..."
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-brown">
                    Coupon / Code promo à mettre en avant (optionnel)
                  </label>
                  <select
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  >
                    <option value="">Aucun coupon</option>
                    {activePromos.map((p) => (
                      <option key={p.id} value={p.code}>
                        {p.code} — {promoLabel(p)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-brown">
                      Libellé du bouton
                    </label>
                    <input
                      type="text"
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-brown">
                      Lien du bouton
                    </label>
                    <input
                      type="text"
                      value={ctaUrl}
                      onChange={(e) => setCtaUrl(e.target.value)}
                      placeholder="/boutique"
                      className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                    />
                  </div>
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
                    {saving ? 'Enregistrement...' : 'Enregistrer le brouillon'}
                  </button>
                </div>
              </form>

              {/* Live preview */}
              <div className="lg:col-span-6">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cocoa">
                  Aperçu de l’e-mail
                </p>
                <div className="overflow-hidden rounded-2xl border border-border bg-[#FAF7F0] shadow-sm">
                  <div className="bg-[#493024] px-6 py-4 text-center">
                    <span className="font-logo text-sm font-bold uppercase tracking-[0.28em] text-white">
                      Saniya Beauty
                    </span>
                  </div>
                  <div className="space-y-3 bg-white p-6">
                    <h3 className="font-serif text-xl font-semibold text-[#493024]">
                      {headline || 'Titre de votre campagne'}
                    </h3>
                    {previewParagraphs.length === 0 ? (
                      <p className="text-sm text-cocoa/70">
                        Votre message apparaîtra ici en temps réel...
                      </p>
                    ) : (
                      previewParagraphs.map((p, idx) => (
                        <p key={idx} className="text-sm leading-relaxed text-[#493024]">
                          {p}
                        </p>
                      ))
                    )}

                    {promoCode && (
                      <div className="rounded-xl border border-dashed border-[#626D48] bg-[#FAF7F0] p-4 text-center">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#626D48]">
                          {promoLabel(selectedPromo) || 'Offre privilège'}
                        </p>
                        {selectedPromo?.description && (
                          <p className="mt-1 text-xs text-[#795039]">
                            {selectedPromo.description}
                          </p>
                        )}
                        <p className="mt-2 text-lg font-bold tracking-[0.15em] text-[#493024]">
                          {promoCode}
                        </p>
                      </div>
                    )}

                    <div className="pt-2 text-center">
                      <span className="inline-block rounded-lg bg-[#626D48] px-6 py-2.5 text-sm font-semibold text-white">
                        {ctaLabel || 'Découvrir la boutique'}
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-border bg-[#FAF7F0] px-6 py-3 text-center text-[11px] text-[#795039]">
                    Saniya Beauty — Soins naturels pour la peau et les cheveux
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
