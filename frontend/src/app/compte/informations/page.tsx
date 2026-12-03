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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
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

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    try {
      await apiClient.delete('/api/me', {
        password: deletePassword || undefined,
      });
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
        <div className="rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-semibold text-brown">Mes informations</h2>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-firstName" className="block text-xs font-semibold text-brown">
                  Prénom *
                </label>
                <input
                  id="profile-firstName"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="profile-lastName" className="block text-xs font-semibold text-brown">
                  Nom *
                </label>
                <input
                  id="profile-lastName"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-email" className="block text-xs font-semibold text-brown">
                  E-mail
                </label>
                <input
                  id="profile-email"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="mt-1.5 w-full rounded-xl border border-border bg-cream/60 px-4 py-2.5 text-sm text-cocoa"
                />
              </div>
              <div>
                <label htmlFor="profile-phone" className="block text-xs font-semibold text-brown">
                  Téléphone
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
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
              className="inline-flex items-center gap-2 rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
            >
              <Save className="h-4 w-4" strokeWidth={1.5} />
              <span>{saving ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
            </button>
          </form>
        </div>

        {/* RGPD Section */}
        <div className="rounded-2xl border border-border/80 bg-beige/55 p-6 shadow-sm">
          <h3 className="font-serif text-xl font-semibold text-brown">
            Données personnelles (RGPD)
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-cocoa sm:text-sm">
            Conformément au RGPD, vous pouvez exporter l’ensemble de vos données personnelles ou
            demander la suppression de votre compte.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href="/api/me/export"
              download="mes-donnees-saniya-beauty.json"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-offwhite px-5 py-2 text-xs font-medium text-brown shadow-sm hover:bg-cream sm:text-sm"
            >
              <Download className="h-4 w-4" strokeWidth={1.5} />
              <span>Exporter mes données (JSON)</span>
            </a>

            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                setDeletePassword('');
                setShowDeleteConfirm((v) => !v);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-pink-range px-5 py-2 text-xs font-medium text-red-800 hover:bg-red-100 disabled:opacity-60 sm:text-sm"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              <span>Supprimer mon compte</span>
            </button>
          </div>

          {showDeleteConfirm && (
            <form
              onSubmit={handleDeleteAccount}
              className="mt-4 space-y-3 rounded-xl border border-red-200 bg-offwhite p-4"
            >
              <p className="text-xs font-medium text-red-900 sm:text-sm">
                Cette action est irréversible : vos données personnelles seront anonymisées
                conformément au RGPD. Saisissez votre mot de passe pour confirmer :
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="password"
                  aria-label="Votre mot de passe pour confirmer la suppression"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Votre mot de passe"
                  className="min-w-[220px] flex-1 rounded-xl border border-border bg-offwhite px-3.5 py-2 text-sm text-brown focus:border-red-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={deleting}
                  className="rounded-lg bg-red-700 px-5 py-2 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-60 sm:text-sm"
                >
                  {deleting ? 'Suppression...' : 'Confirmer la suppression'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-brown hover:bg-beige sm:text-sm"
                >
                  Annuler
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AccountShell>
  );
}
