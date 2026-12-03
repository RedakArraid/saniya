'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { COUNTRIES } from '@/lib/format';
import { useStore } from '@/components/providers/StoreContext';
import type { Address } from '@/lib/types';
import { AccountShell } from '@/components/account/AccountShell';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  line1: '',
  line2: '',
  postalCode: '',
  city: '',
  country: 'FR',
  phone: '',
  isDefault: false,
};

export default function MesAdressesPage() {
  const { user } = useStore();
  const queryClient = useQueryClient();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const addressesQuery = useQuery({
    queryKey: ['me-addresses'],
    queryFn: () => apiClient.get<Address[]>('/api/me/addresses'),
    enabled: Boolean(user),
  });

  const addresses = addressesQuery.data ?? [];

  const openNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      phone: user?.phone || '',
    });
    setShowForm(true);
  };

  const openEdit = (addr: Address) => {
    setEditingId(addr.id);
    setForm({
      firstName: addr.firstName,
      lastName: addr.lastName,
      line1: addr.line1,
      line2: addr.line2 || '',
      postalCode: addr.postalCode,
      city: addr.city,
      country: addr.country,
      phone: addr.phone,
      isDefault: addr.isDefault,
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        line2: form.line2.trim() || null,
      };
      if (editingId) {
        await apiClient.patch(`/api/me/addresses/${editingId}`, payload);
        toast.success('Adresse mise à jour.');
      } else {
        await apiClient.post('/api/me/addresses', payload);
        toast.success('Adresse ajoutée.');
      }
      await queryClient.invalidateQueries({ queryKey: ['me-addresses'] });
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Supprimer cette adresse ?')) return;
    try {
      await apiClient.delete(`/api/me/addresses/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['me-addresses'] });
      toast.success('Adresse supprimée.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible de supprimer.');
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await apiClient.patch(`/api/me/addresses/${id}/default`);
      await queryClient.invalidateQueries({ queryKey: ['me-addresses'] });
      toast.success('Adresse par défaut mise à jour.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  return (
    <AccountShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-brown">Mes adresses</h2>
            <p className="text-xs text-cocoa sm:text-sm">
              Gérez vos adresses de livraison pour commander plus rapidement.
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-lg bg-green px-5 py-2.5 text-xs font-medium text-white hover:bg-green-dark sm:text-sm"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Ajouter une adresse</span>
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-green/40 bg-offwhite p-6 shadow-sm"
          >
            <h3 className="font-serif text-xl font-semibold text-brown">
              {editingId ? 'Modifier l’adresse' : 'Nouvelle adresse'}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                aria-label="Prénom"
                placeholder="Prénom *"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown"
              />
              <input
                type="text"
                required
                aria-label="Nom"
                placeholder="Nom *"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown"
              />
              <input
                type="text"
                required
                aria-label="Adresse"
                placeholder="Adresse *"
                value={form.line1}
                onChange={(e) => setForm({ ...form, line1: e.target.value })}
                className="rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown sm:col-span-2"
              />
              <input
                type="text"
                aria-label="Complément d'adresse"
                placeholder="Complément (facultatif)"
                value={form.line2}
                onChange={(e) => setForm({ ...form, line2: e.target.value })}
                className="rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown sm:col-span-2"
              />
              <input
                type="text"
                required
                aria-label="Code postal"
                placeholder="Code postal *"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                className="rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown"
              />
              <input
                type="text"
                required
                aria-label="Ville"
                placeholder="Ville *"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown"
              />
              <select
                aria-label="Pays"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className="rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                required
                aria-label="Téléphone"
                placeholder="Téléphone *"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-brown">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                className="h-4 w-4 accent-green"
              />
              <span>Définir comme adresse par défaut</span>
            </label>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-green px-6 py-2 text-sm font-medium text-white hover:bg-green-dark"
              >
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-brown hover:bg-beige"
              >
                Annuler
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="flex flex-col justify-between rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brown">
                    <MapPin className="h-4 w-4 text-green" strokeWidth={1.5} />
                    {addr.firstName} {addr.lastName}
                  </span>
                  {addr.isDefault && (
                    <span className="rounded-full border border-sage/50 bg-green-pale px-2.5 py-0.5 text-[11px] font-medium text-green-dark">
                      Par défaut
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-brown">{addr.line1}</p>
                {addr.line2 && <p className="text-sm text-brown">{addr.line2}</p>}
                <p className="text-sm text-brown">
                  {addr.postalCode} {addr.city},{' '}
                  {COUNTRIES.find((c) => c.code === addr.country)?.label || addr.country}
                </p>
                <p className="mt-1 text-xs text-cocoa">{addr.phone}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                {!addr.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(addr.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1 text-xs font-medium text-brown hover:bg-green-pale"
                  >
                    <Check className="h-3 w-3" strokeWidth={1.5} />
                    Par défaut
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(addr)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1 text-xs font-medium text-brown hover:bg-beige"
                >
                  <Pencil className="h-3 w-3" strokeWidth={1.5} />
                  Modifier
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(addr.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium text-red-700 hover:bg-pink-range"
                >
                  <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                  Supprimer
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AccountShell>
  );
}
