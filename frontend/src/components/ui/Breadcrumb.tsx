import React from 'react';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Fil d'Ariane" className="py-3 text-xs text-cocoa sm:text-[13px]">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/" className="inline-flex items-center gap-1 hover:text-brown">
            <Home className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Accueil</span>
          </Link>
        </li>
        {items.map((item, idx) => (
          <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-cocoa/60" strokeWidth={1.5} />
            {item.href ? (
              <Link href={item.href} className="hover:text-brown">
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-brown">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
