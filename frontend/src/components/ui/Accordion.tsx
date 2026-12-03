'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/format';

export interface AccordionItem {
  id: string;
  question: string;
  answer: string;
}

export function Accordion({ items }: { items: AccordionItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div
            key={item.id}
            className="overflow-hidden rounded-xl border border-border/80 bg-offwhite shadow-sm"
          >
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-brown transition hover:bg-cream/60 sm:text-[15px]"
            >
              <span>{item.question}</span>
              <ChevronDown
                strokeWidth={1.5}
                className={cn(
                  'h-4 w-4 shrink-0 text-brown/70 transition-transform duration-200',
                  isOpen && 'rotate-180',
                )}
              />
            </button>
            {isOpen && (
              <div className="border-t border-border/60 bg-cream/40 px-5 py-4 text-sm font-normal leading-relaxed text-brown/90">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
