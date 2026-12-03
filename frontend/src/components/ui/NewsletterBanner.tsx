'use client';

import React, { useState } from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';

export function NewsletterBanner() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await apiClient.post('/api/newsletter/subscribe', { email: email.trim() });
      toast.success('Merci ! Vous êtes inscrit(e) à la newsletter Saniya Beauty.');
      setEmail('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Adresse e-mail invalide.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6">
      <div className="relative overflow-hidden rounded-2xl bg-green px-6 py-5 text-white shadow-sm sm:px-8 sm:py-6">
        <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4 sm:items-center">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/30 bg-white/10">
              <Mail className="h-5 w-5 text-white" strokeWidth={1.6} />
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold sm:text-xl">
                Rejoignez la communauté Saniya Beauty !
              </h3>
              <p className="text-xs text-white/90 sm:text-sm">
                Recevez nos conseils, nouveautés et offres exclusives.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex w-full max-w-md items-center rounded-full bg-white p-1 shadow-sm"
          >
            <input
              type="email"
              required
              aria-label="Adresse e-mail pour la newsletter"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Votre adresse e-mail"
              className="min-w-0 flex-1 rounded-full bg-transparent px-4 py-2 text-sm text-brown placeholder:text-brown/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brown px-5 py-2 text-xs font-semibold text-white transition hover:bg-brown-dark disabled:opacity-60 sm:text-sm"
            >
              <span>{loading ? 'Envoi...' : "S'inscrire"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
