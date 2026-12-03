import React from 'react';
import Link from 'next/link';
import { SiteShell } from '@/components/layout/SiteShell';

export default function NotFoundPage() {
  return (
    <SiteShell>
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-20 text-center">
        <span className="rounded-full bg-green-pale px-4 py-1 text-xs font-semibold text-green-dark">
          Erreur 404
        </span>
        <h1 className="mt-4 font-serif text-3xl font-semibold text-brown sm:text-4xl">
          Page introuvable
        </h1>
        <p className="mt-3 text-sm text-brown/80 sm:text-base">
          Désolé, la page que vous recherchez semble avoir disparu ou a été déplacée.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-full bg-green px-6 py-2.5 text-sm font-semibold text-white hover:bg-green-dark"
          >
            Retour à l’accueil
          </Link>
          <Link
            href="/boutique"
            className="rounded-full border border-border bg-white px-6 py-2.5 text-sm font-semibold text-brown hover:bg-beige"
          >
            Voir la boutique
          </Link>
        </div>
      </div>
    </SiteShell>
  );
}
