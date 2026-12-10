'use client';

import React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';
import { PaymentBadges } from '@/components/ui/AfricaIcon';

export function Footer() {
  const { settings } = useStore();
  const socials = settings.socialLinks || {};

  return (
    <footer className="bg-brown text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[1.2fr_1fr_1fr_1fr_1fr] md:gap-0">
          {/* Col 1: Brand + Social */}
          <div className="col-span-2 md:col-span-1 md:pr-6">
            <Link
              href="/"
              className="inline-block whitespace-nowrap font-logo text-sm font-bold uppercase tracking-[0.22em] text-white xl:text-base xl:tracking-[0.26em]"
            >
              Saniya Beauty
            </Link>
            <p className="mt-2 text-xs leading-relaxed text-white/80">
              Soins naturels au beurre de karité
            </p>
            <div className="mt-4 flex items-center gap-2.5">
              <a
                href={socials.instagram || '#'}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 text-white/90 transition hover:bg-white/10"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a
                href={socials.tiktok || '#'}
                target="_blank"
                rel="noreferrer"
                aria-label="TikTok"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 text-white/90 transition hover:bg-white/10"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
                </svg>
              </a>
              <a
                href={socials.facebook || '#'}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 text-white/90 transition hover:bg-white/10"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>
              <a
                href={socials.youtube || '#'}
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 text-white/90 transition hover:bg-white/10"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="5" width="20" height="14" rx="4" />
                  <polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none" />
                </svg>
              </a>
            </div>
          </div>

          {/* Col 2: Boutique */}
          <div className="md:border-l md:border-white/15 md:px-6">
            <h3 className="text-sm font-semibold text-white">Boutique</h3>
            <ul className="mt-3 space-y-2 text-xs text-white/80">
              <li>
                <Link href="/boutique/corps" className="hover:text-white hover:underline">
                  Gamme Corps
                </Link>
              </li>
              <li>
                <Link href="/boutique/cheveux" className="hover:text-white hover:underline">
                  Gamme Cheveux
                </Link>
              </li>
              <li>
                <Link href="/boutique/pure" className="hover:text-white hover:underline">
                  Gamme Pure
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Informations */}
          <div className="md:border-l md:border-white/15 md:px-6">
            <h3 className="text-sm font-semibold text-white">Informations</h3>
            <ul className="mt-3 space-y-2 text-xs text-white/80">
              <li>
                <Link href="/a-propos" className="hover:text-white hover:underline">
                  À propos
                </Link>
              </li>
              <li>
                <Link href="/conseils" className="hover:text-white hover:underline">
                  Le journal beauté
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-white hover:underline">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white hover:underline">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Aide */}
          <div className="md:border-l md:border-white/15 md:px-6">
            <h3 className="text-sm font-semibold text-white">Aide</h3>
            <ul className="mt-3 space-y-2 text-xs text-white/80">
              <li>
                <Link href="/livraison-retours" className="hover:text-white hover:underline">
                  Livraison et retours
                </Link>
              </li>
              <li>
                <Link href="/cgv" className="hover:text-white hover:underline">
                  Conditions générales
                </Link>
              </li>
              <li>
                <Link href="/confidentialite" className="hover:text-white hover:underline">
                  Politique de confidentialité
                </Link>
              </li>
              <li>
                <Link href="/suivi-commande" className="hover:text-white hover:underline">
                  Suivre ma commande
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 5: Paiement sécurisé */}
          <div className="col-span-2 md:col-span-1 md:border-l md:border-white/15 md:pl-6">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Paiement sécurisé</span>
            </h3>
            <div className="mt-3">
              <PaymentBadges />
            </div>
            <p className="mt-3 text-[11px] text-white/70">
              <Link href="/mentions-legales" className="hover:text-white hover:underline">
                Mentions légales
              </Link>
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/15 bg-brown-dark">
        <div className="mx-auto max-w-7xl px-4 py-3.5 text-center text-xs text-white/80 sm:px-6">
          © 2026 Saniya Beauty. Tous droits réservés.
        </div>
      </div>
    </footer>
  );
}
