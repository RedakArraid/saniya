'use client';

import React from 'react';
import Link from 'next/link';
import { SiteShell } from '@/components/layout/SiteShell';

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <SiteShell>
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-brown">
          Oups, une erreur est survenue
        </h1>
        <p className="mt-3 text-sm text-brown/80">
          Nous n’avons pas pu afficher cette page pour le moment.
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-green px-6 py-2.5 text-sm font-semibold text-white hover:bg-green-dark"
          >
            Réessayer
          </button>
          <Link
            href="/"
            className="rounded-full border border-border bg-white px-6 py-2.5 text-sm font-semibold text-brown hover:bg-beige"
          >
            Accueil
          </Link>
        </div>
      </div>
    </SiteShell>
  );
}
