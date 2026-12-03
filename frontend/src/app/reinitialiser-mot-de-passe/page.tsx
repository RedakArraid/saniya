'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';

export default function ReinitialiserMotDePassePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error('Lien de réinitialisation invalide ou expiré.');
      return;
    }
    if (password.length < 8) {
      toast.error('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/api/auth/reset-password', { token, password });
      toast.success('Votre mot de passe a été mis à jour !');
      router.push('/compte/connexion');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lien invalide ou expiré.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteShell>
      <PageHero
        title="Nouveau mot de passe"
        subtitle="Choisissez un nouveau mot de passe sécurisé pour votre compte."
      />
      <div className="mx-auto max-w-md px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-border/80 bg-offwhite p-6 shadow-sm sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-brown">
                Nouveau mot de passe *
              </label>
              <div className="relative mt-1.5">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-4 text-sm text-brown focus:border-green focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-brown">
                Confirmer le mot de passe *
              </label>
              <div className="relative mt-1.5">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-4 text-sm text-brown focus:border-green focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-green px-6 py-3 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
            >
              {loading ? 'Enregistrement...' : 'Enregistrer le mot de passe'}
            </button>

            <div className="text-center">
              <Link href="/compte/connexion" className="text-xs text-brown hover:underline">
                Retour à la connexion
              </Link>
            </div>
          </form>
        </div>
      </div>
    </SiteShell>
  );
}
