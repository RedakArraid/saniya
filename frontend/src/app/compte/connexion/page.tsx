'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Gift, Heart, Lock, Mail, Tag, User, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { useStore } from '@/components/providers/StoreContext';
import type { User as UserType } from '@/lib/types';
import { SiteShell } from '@/components/layout/SiteShell';
import { PageHero } from '@/components/ui/PageHero';
import { ReassuranceBar } from '@/components/ui/ReassuranceBar';

export default function ConnexionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refetchUser, settings } = useStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const nextUrl = searchParams.get('next') || '/compte';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiClient.post<{ user: UserType }>('/api/auth/login', {
        email: email.trim(),
        password,
        remember,
      });
      await refetchUser();
      toast.success(`Ravi de vous revoir, ${res.user.firstName} !`);
      if (res.user.role === 'ADMIN' && nextUrl === '/compte') {
        router.push('/admin');
      } else {
        router.push(nextUrl);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Identifiants invalides.');
    } finally {
      setLoading(false);
    }
  };

  const showSocial = settings.googleEnabled || settings.facebookEnabled;

  return (
    <SiteShell>
      <PageHero
        title="Mon compte Saniya Beauty"
        subtitle="Connectez-vous à votre espace client ou créez un compte pour profiter de tous nos avantages."
      />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid overflow-hidden rounded-3xl border border-border/80 bg-beige/45 shadow-sm lg:grid-cols-12">
          {/* Left: Login Form */}
          <div className="bg-offwhite p-6 sm:p-10 lg:col-span-6">
            <h2 className="font-serif text-3xl font-semibold text-brown">Connexion</h2>
            <p className="mt-1 text-sm text-cocoa">Accédez à votre espace client.</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-brown">
                  E-mail <span className="text-red-600">*</span>
                </label>
                <div className="relative mt-1.5">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                  <input
                    id="login-email"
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
                <label htmlFor="login-password" className="block text-sm font-medium text-brown">
                  Mot de passe <span className="text-red-600">*</span>
                </label>
                <div className="relative mt-1.5">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa/70" strokeWidth={1.5} />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Votre mot de passe"
                    className="w-full rounded-xl border border-border bg-offwhite py-2.5 pl-10 pr-10 text-sm text-brown focus:border-green focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-brown/60 hover:text-brown"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-brown">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-green"
                  />
                  <span>Se souvenir de moi</span>
                </label>

                <Link
                  href="/mot-de-passe-oublie"
                  className="font-medium text-brown underline hover:text-green"
                >
                  Mot de passe oublié ?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-green px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark disabled:opacity-60"
              >
                <User className="h-4 w-4" strokeWidth={1.5} />
                <span>{loading ? 'Connexion...' : 'Se connecter'}</span>
              </button>
            </form>

            {showSocial && (
              <div className="mt-6">
                <div className="relative flex items-center justify-center">
                  <span className="h-px flex-1 bg-border" />
                  <span className="px-3 text-xs text-cocoa">Ou se connecter avec</span>
                  <span className="h-px flex-1 bg-border" />
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {settings.googleEnabled && (
                    <a
                      href="/api/auth/google"
                      className="flex items-center justify-center gap-2 rounded-lg border border-border bg-offwhite px-4 py-2.5 text-sm font-medium text-brown hover:bg-cream"
                    >
                      <span>Google</span>
                    </a>
                  )}
                  {settings.facebookEnabled && (
                    <a
                      href="/api/auth/facebook"
                      className="flex items-center justify-center gap-2 rounded-lg border border-border bg-offwhite px-4 py-2.5 text-sm font-medium text-brown hover:bg-cream"
                    >
                      <span>Facebook</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Register Benefits */}
          <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-6">
            <div>
              <h2 className="font-serif text-3xl font-semibold text-brown">Créer un compte</h2>
              <p className="mt-1.5 text-sm font-normal leading-relaxed text-brown/90">
                Rejoignez la communauté Saniya Beauty et profitez d’une expérience personnalisée.
              </p>

              <ul className="mt-6 space-y-4">
                {[
                  { icon: <Gift className="h-5 w-5" strokeWidth={1.5} />, text: 'Suivez vos commandes en temps réel' },
                  { icon: <Heart className="h-5 w-5" strokeWidth={1.5} />, text: 'Enregistrez vos produits favoris' },
                  { icon: <Tag className="h-5 w-5" strokeWidth={1.5} />, text: 'Profitez d’offres exclusives' },
                  { icon: <User className="h-5 w-5" strokeWidth={1.5} />, text: 'Recevez des conseils personnalisés' },
                ].map((item) => (
                  <li key={item.text} className="flex items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sage/50 bg-green-pale text-green-dark">
                      {item.icon}
                    </span>
                    <span className="text-sm font-medium text-brown">{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={`/compte/inscription${nextUrl !== '/compte' ? `?next=${encodeURIComponent(nextUrl)}` : ''}`}
              className="mt-8 flex w-full items-center justify-center gap-2 rounded-lg bg-green px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.5} />
              <span>Créer mon compte</span>
            </Link>
          </div>
        </div>
      </div>

      <ReassuranceBar variant={5} />
    </SiteShell>
  );
}
