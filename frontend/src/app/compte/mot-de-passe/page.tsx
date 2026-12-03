'use client';

import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { AccountShell } from '@/components/account/AccountShell';

export default function ModifierMotDePassePage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Les nouveaux mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      await apiClient.patch('/api/me/password', {
        currentPassword,
        newPassword,
      });
      toast.success('Votre mot de passe a été modifié avec succès.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la modification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccountShell>
      <div className="max-w-xl rounded-2xl border border-border/80 bg-offwhite p-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Lock className="h-5 w-5 text-green" strokeWidth={1.5} />
          <h2 className="font-serif text-2xl font-semibold text-brown">
            Modifier mon mot de passe
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="pwd-current" className="block text-xs font-semibold text-brown">
              Mot de passe actuel *
            </label>
            <input
              id="pwd-current"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pwd-new" className="block text-xs font-semibold text-brown">
              Nouveau mot de passe * (8 car. min)
            </label>
            <input
              id="pwd-new"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pwd-confirm" className="block text-xs font-semibold text-brown">
              Confirmer le nouveau mot de passe *
            </label>
            <input
              id="pwd-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
          >
            {loading ? 'Modification...' : 'Mettre à jour le mot de passe'}
          </button>
        </form>
      </div>
    </AccountShell>
  );
}
