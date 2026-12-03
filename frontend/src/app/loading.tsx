import React from 'react';

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-cream">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-beige border-t-green" />
        <p className="text-xs font-medium tracking-wide text-brown/70">Chargement en cours...</p>
      </div>
    </div>
  );
}
