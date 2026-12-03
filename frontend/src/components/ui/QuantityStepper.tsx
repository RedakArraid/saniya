'use client';

import React from 'react';
import { Minus, Plus } from 'lucide-react';

export function QuantityStepper({
  value,
  min = 1,
  max = 99,
  onChange,
  disabled = false,
  size = 'md',
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
}) {
  const height = size === 'sm' ? 'h-8' : 'h-10';
  const btnWidth = size === 'sm' ? 'w-8' : 'w-10';

  return (
    <div
      role="group"
      aria-label="Sélecteur de quantité"
      className={`inline-flex items-center rounded-lg border border-border bg-offwhite ${height}`}
    >
      <button
        type="button"
        aria-label="Diminuer la quantité"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={`${btnWidth} flex h-full items-center justify-center text-brown transition hover:bg-beige disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
      <span
        aria-live="polite"
        className="min-w-[2.25rem] text-center text-sm font-semibold text-brown"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="Augmenter la quantité"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={`${btnWidth} flex h-full items-center justify-center text-brown transition hover:bg-beige disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
    </div>
  );
}
