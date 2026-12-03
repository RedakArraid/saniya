'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { formatPrice } from '@/lib/format';
import type { PromoCodeAdmin, PromoType } from '@/lib/types';
import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminPromosPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PromoCodeAdmin | null>(null);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<PromoType>('PERCENT');
  const [value, setValue] = useState('10');
  const [minSubtotalEuros, setMinSubtotalEuros] = useState('0');
  const [maxUses, setMaxUses] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const promosQuery = useQuery({
    queryKey: ['admin-promos'],
    queryFn: () => apiClient.get<PromoCodeAdmin[]>('/api/admin/promos'),
  });

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setDescription('');
    setType('PERCENT');
    setValue('10');
    setMinSubtotalEuros('0');
    setMaxUses('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (p: PromoCodeAdmin) => {
    setEditing(p);
    setCode(p.code);
    setDescription(p.description || '');
    setType(p.type);
    setValue(p.type === 'FIXED' ? (p.value / 100).toFixed(2) : String(p.value));
    setMinSubtotalEuros((p.minSubtotalCents / 100).toFixed(2));
    setMaxUses(p.maxUses ? String(p.maxUses) : '');
    setIsActive(p.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const numericVal = parseFloat(value.replace(',', '.')) || 0;
      const payload = {
        code: code.trim().toUpperCase(),
        description: description.trim() || null,
        type,
        value: type === 'FIXED' ? Math.round(numericVal * 100) : Math.round(numericVal),
        minSubtotalCents: Math.round((parseFloat(minSubtotalEuros.replace(',', '.')) || 0) * 100),
        maxUses: maxUses.trim() ? parseInt(maxUses, 10) : null,
        isActive,
      };
      if (editing) {
        await apiClient.patch(`/api/admin/promos/${editing.id}`, payload);
        toast.success('Code promo mis à jour.');
      } else {
        await apiClient.post('/api/admin/promos', payload);
        toast.success('Code promo créé.');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-promos'] });
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Supprimer ce code promo ?')) return;
    try {
      await apiClient.delete(`/api/admin/promos/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-promos'] });
      toast.success('Code promo supprimé.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const promos = promosQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-brown">Codes promo</h1>
            <p className="text-sm text-brown/75">
              Créez et gérez vos offres promotionnelles.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Nouveau code promo</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border/80 bg-offwhite shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-cream/60 text-xs uppercase text-cocoa">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Type / Valeur</th>
                <th className="px-4 py-3">Minimum</th>
                <th className="px-4 py-3">Utilisations</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {promos.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-brown">{p.code}</p>
                    {p.description && <p className="text-xs text-brown/70">{p.description}</p>}
                  </td>
                  <td className="px-4 py-3">
                    {p.type === 'PERCENT'
                      ? `-${p.value} %`
                      : p.type === 'FIXED'
                        ? `-${formatPrice(p.value)}`
                        : 'Livraison offerte'}
                  </td>
                  <td className="px-4 py-3">{formatPrice(p.minSubtotalCents)}</td>
                  <td className="px-4 py-3">
                    {p.usedCount}
                    {p.maxUses ? ` / ${p.maxUses}` : ''}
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
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="rounded-lg border border-border p-1.5 text-brown hover:bg-beige"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        className="rounded-lg border border-border p-1.5 text-red-700 hover:bg-pink-range"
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

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? `Modifier ${editing.code}` : 'Nouveau code promo'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-lg rounded-3xl border border-border bg-offwhite p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-serif text-xl font-semibold text-brown">
                {editing ? `Modifier ${editing.code}` : 'Nouveau code promo'}
              </h2>
              <button
                type="button"
                aria-label="Fermer la fenêtre code promo"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-brown/70 hover:bg-beige"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-brown">Code *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="BIENVENUE10"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Type *</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as PromoType)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  >
                    <option value="PERCENT">Pourcentage (%)</option>
                    <option value="FIXED">Montant fixe (€)</option>
                    <option value="FREE_SHIPPING">Livraison offerte</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-brown">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-brown">
                    {type === 'PERCENT' ? 'Réduction (%)' : type === 'FIXED' ? 'Montant (€)' : 'Valeur'}
                  </label>
                  <input
                    type="text"
                    disabled={type === 'FREE_SHIPPING'}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown disabled:bg-cream"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Min. panier (€)</label>
                  <input
                    type="text"
                    value={minSubtotalEuros}
                    onChange={(e) => setMinSubtotalEuros(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brown">Max utilisations</label>
                  <input
                    type="number"
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                    placeholder="Illimité"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm text-brown"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-brown">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-green"
                />
                <span>Code promo actif</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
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
                  className="rounded-lg bg-green px-6 py-2 text-sm font-medium text-white hover:bg-green-dark"
                >
                  {saving ? '...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
