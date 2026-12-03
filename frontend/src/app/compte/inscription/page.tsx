'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail, Phone, User, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { useStore } from '@/components/providers/StoreContext';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';

export default function InscriptionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refetchUser } = useStore();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newsletterOptIn, setNewsletterOptIn] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const nextUrl = searchParams.get('next') || '/compte';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      await apiClient.post('/api/auth/register', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        newsletterOptIn,
      });
      await refetchUser();
      toast.success('Compte créé avec succès ! Bienvenue chez Saniya Beauty.');
      router.push(nextUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la création du compte.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SiteShell>
      <PageHero
        title="Créer mon compte"
        subtitle="Rejoignez la communauté Saniya Beauty en quelques secondes."
      />

      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <div className="rounded-3xl border border-border/80 bg-offwhite p-6 shadow-sm sm:p-10">
          <h2 className="font-serif text-2xl font-semibold text-brown sm:text-3xl">
            Informations personnelles
          </h2>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="register-firstName" className="block text-sm font-medium text-brown">
                  Prénom *
                </label>
                <div className="relative mt-1.5">
                  <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                  <input
                    id="register-firstName"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Marie"
                    className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-4 text-sm text-brown focus:border-green focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="register-lastName" className="block text-sm font-medium text-brown">
                  Nom *
                </label>
                <div className="relative mt-1.5">
                  <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                  <input
                    id="register-lastName"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Kouadio"
                    className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-4 text-sm text-brown focus:border-green focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="register-email" className="block text-sm font-medium text-brown">
                  E-mail *
                </label>
                <div className="relative mt-1.5">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                  <input
                    id="register-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="votre@email.com"
                    className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-4 text-sm text-brown focus:border-green focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="register-phone" className="block text-sm font-medium text-brown">
                  Téléphone
                </label>
                <div className="relative mt-1.5">
                  <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                  <input
                    id="register-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="06 00 00 00 00"
                    className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-4 text-sm text-brown focus:border-green focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="register-password" className="block text-sm font-medium text-brown">
                  Mot de passe * (8 car. min)
                </label>
                <div className="relative mt-1.5">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-10 text-sm text-brown focus:border-green focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-brown/60"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-confirmPassword"
                  className="block text-sm font-medium text-brown"
                >
                  Confirmer le mot de passe *
                </label>
                <div className="relative mt-1.5">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                  <input
                    id="register-confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-4 text-sm text-brown focus:border-green focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 pt-2 text-xs text-brown sm:text-sm">
              <input
                type="checkbox"
                checked={newsletterOptIn}
                onChange={(e) => setNewsletterOptIn(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-green"
              />
              <span>
                J’accepte de recevoir les conseils beauté et offres exclusives Saniya Beauty
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-green px-6 py-3 text-sm font-medium text-white shadow-sm hover:bg-green-dark disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.5} />
              <span>{loading ? 'Création en cours...' : 'Créer mon compte'}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-cocoa">
            Vous avez déjà un compte ?{' '}
            <Link href="/compte/connexion" className="font-semibold text-green hover:underline">
              Se connecter
            </Link>
          </p>
        </div>
      </div>

      <ReassuranceBar variant={5} />
    </SiteShell>
  );
}
