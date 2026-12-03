'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';

export default function MotDePasseOubliePage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiClient.post('/api/auth/forgot-password', { email: email.trim() });
      setSent(true);
      toast.success('Si cet e-mail existe, un lien de réinitialisation vient d’être envoyé.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteShell>
      <PageHero
        title="Mot de passe oublié"
        subtitle="Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation."
      />
      <div className="mx-auto max-w-md px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-border/80 bg-offwhite p-6 shadow-sm sm:p-8">
          {sent ? (
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-sage/50 bg-green-pale text-green-dark">
                <Mail className="h-6 w-6" strokeWidth={1.5} />
              </div>
              <h2 className="mt-4 font-serif text-xl font-semibold text-brown">
                E-mail envoyé !
              </h2>
              <p className="mt-2 text-sm text-cocoa">
                Vérifiez votre boîte de réception (et vos spams) pour réinitialiser votre mot de
                passe.
              </p>
              <Link
                href="/compte/connexion"
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-green px-6 py-2.5 text-sm font-medium text-white hover:bg-green-dark"
              >
                Retour à la connexion
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-brown">Adresse e-mail *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="votre@email.com"
                  className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-4 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-green px-6 py-3 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
              >
                {loading ? 'Envoi...' : 'Envoyer le lien'}
              </button>

              <Link
                href="/compte/connexion"
                className="flex items-center justify-center gap-1.5 pt-2 text-xs font-medium text-brown hover:text-green"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Retour à la connexion</span>
              </Link>
            </form>
          )}
        </div>
      </div>
    </SiteShell>
  );
}
