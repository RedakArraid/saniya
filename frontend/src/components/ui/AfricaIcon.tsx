import React from 'react';

export function AfricaIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12.5 3.5c2.4-.3 5.2.2 7.5 1.1 1.7.7 2.8 1.9 3.6 3.5.5 1 1.7 1.7 2.5 2.4.9.8 1.2 1.8.6 2.8-.6 1-1.5 1.9-2 3-.6 1.3-.9 2.7-1.6 3.9-.8 1.5-2 2.9-2.8 4.4-.7 1.3-1.2 2.8-2.3 3.7-.9.7-2.1.4-2.8-.4-.7-.9-.9-2.2-1.2-3.3-.4-1.5-.8-3-1.5-4.4-.6-1.2-1.5-2.1-2.5-2.9-1.1-.8-2.7-.9-3.9-1.7-1.1-.7-1.7-2.1-1.5-3.4.2-1.4 1.2-2.7 2-3.8 1-1.3 2.1-2.7 3.6-3.7 1-.7 1.8-1 2.5-1.2Z" />
      <path d="M25.5 22.5c.6-.7 1.2-.2 1.1.7-.1.9-.6 1.8-1.2 2.1-.5.2-.9-.3-.8-.9.1-.7.5-1.4.9-1.9Z" />
    </svg>
  );
}

export function PaymentBadges({ includeCB = false }: { includeCB?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex h-7 min-w-[42px] items-center justify-center rounded border border-border/60 bg-offwhite px-2 text-[11px] font-extrabold tracking-tight text-[#1A1F71] shadow-sm">
        VISA
      </span>
      <span
        className="inline-flex h-7 min-w-[42px] items-center justify-center rounded border border-border/60 bg-offwhite px-2 shadow-sm"
        aria-label="Mastercard"
      >
        <span className="flex items-center">
          <span className="h-3.5 w-3.5 rounded-full bg-[#EB001B]" />
          <span className="-ml-1.5 h-3.5 w-3.5 rounded-full bg-[#F79E1B]/90" />
        </span>
      </span>
      {includeCB && (
        <span className="inline-flex h-7 min-w-[38px] items-center justify-center rounded bg-[#0077A6] px-2 text-[11px] font-extrabold text-white shadow-sm">
          CB
        </span>
      )}
      <span className="inline-flex h-7 items-center justify-center rounded bg-neutral-900 px-2.5 text-[11px] font-semibold tracking-tight text-white shadow-sm">
        Apple Pay
      </span>
      <span className="inline-flex h-7 min-w-[54px] items-center justify-center rounded border border-border/60 bg-offwhite px-2 text-[11px] font-bold italic text-[#003087] shadow-sm">
        PayPal
      </span>
    </div>
  );
}
