'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { useStore } from '@/components/providers/StoreContext';
import { AccountShell } from '@/components/account/AccountShell';

export default function MesInformationsPage() {
  const router = useRouter();
  const { user, refetchUser, logout } = useStore();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setPhone(user.phone || '');
    setNewsletterOptIn(user.newsletterOptIn);
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.patch('/api/me', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || null,
        newsletterOptIn,
      });
      await refetchUser();
      toast.success('Vos informations ont été mises à jour.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      'Êtes-vous sûr(e) de vouloir supprimer définitivement votre compte ? Vos données personnelles seront anonymisées conformément au RGPD.',
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      await apiClient.delete('/api/me', {});
      await logout();
      toast.success('Votre compte a été supprimé.');
      router.push('/');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible de supprimer le compte.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AccountShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-border/70 bg-white p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-semibold text-brown">Mes informations</h2>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-brown">Prénom *</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-brown">Nom *</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-brown">E-mail</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="mt-1.5 w-full rounded-xl border border-border bg-cream/60 px-4 py-2.5 text-sm text-brown/70"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-brown">Téléphone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-sm text-brown">
              <input
                type="checkbox"
                checked={newsletterOptIn}
                onChange={(e) => setNewsletterOptIn(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-green"
              />
              <span>Recevoir les conseils beauté et offres exclusives par e-mail</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-green px-6 py-2.5 text-sm font-semibold text-white hover:bg-green-dark disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
            </button>
          </form>
        </div>

        {/* RGPD Section */}
        <div className="rounded-2xl border border-border/70 bg-beige/55 p-6 shadow-sm">
          <h3 className="font-serif text-xl font-semibold text-brown">
            Données personnelles (RGPD)
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-brown/80 sm:text-sm">
            Conformément au RGPD, vous pouvez exporter l’ensemble de vos données personnelles ou
            demander la suppression de votre compte.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href="/api/me/export"
              download="mes-donnees-saniya-beauty.json"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-5 py-2 text-xs font-semibold text-brown shadow-sm hover:bg-cream sm:text-sm"
            >
              <Download className="h-4 w-4" />
              <span>Exporter mes données (JSON)</span>
            </a>

            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-pink-range px-5 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60 sm:text-sm"
            >
              <Trash2 className="h-4 w-4" />
              <span>{deleting ? 'Suppression...' : 'Supprimer mon compte'}</span>
            </button>
          </div>
        </div>
      </div>
    </AccountShell>
  );
}
