'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie, X } from 'lucide-react';

const COOKIE_CONSENT_KEY = 'saniya_cookie_consent';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(COOKIE_CONSENT_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleChoice = (choice: 'accepted' | 'refused') => {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
    } catch {
      // ignore
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Gestion des cookies"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl rounded-2xl border border-border/80 bg-offwhite/95 p-4 shadow-sm backdrop-blur-sm sm:flex sm:items-center sm:justify-between sm:gap-4"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sage/50 bg-green-pale text-green-dark">
          <Cookie className="h-4 w-4" strokeWidth={1.5} />
        </span>
        <div className="text-xs leading-relaxed text-brown/90 sm:text-sm">
          <p className="font-semibold text-brown">Respect de votre vie privée</p>
          <p>
            Nous utilisons des cookies essentiels au maintien de votre panier et de votre session.{' '}
            <Link href="/confidentialite" className="underline hover:text-green">
              En savoir plus
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="mt-3 flex shrink-0 items-center justify-end gap-2 sm:mt-0">
        <button
          type="button"
          onClick={() => handleChoice('refused')}
          className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-brown transition hover:bg-beige"
        >
          Refuser
        </button>
        <button
          type="button"
          onClick={() => handleChoice('accepted')}
          className="rounded-lg bg-green px-4 py-2 text-xs font-medium text-white transition hover:bg-green-dark"
        >
          Accepter
        </button>
        <button
          type="button"
          aria-label="Fermer"
          onClick={() => handleChoice('refused')}
          className="ml-1 rounded-full p-1 text-brown/60 hover:bg-beige hover:text-brown"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
