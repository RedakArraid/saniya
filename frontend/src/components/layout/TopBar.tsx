'use client';

import React from 'react';
import { Truck, Leaf } from 'lucide-react';
import { useStore } from '@/components/providers/StoreContext';

export function TopBar() {
  const { settings } = useStore();

  return (
    <div className="bg-brown text-white text-xs sm:text-[13px]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-2">
          <Truck className="h-4 w-4 shrink-0 text-white/90" strokeWidth={1.6} />
          <span>{settings.bannerLeftText}</span>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <Leaf className="h-4 w-4 shrink-0 text-white/90" strokeWidth={1.6} />
          <span>{settings.bannerRightText}</span>
        </div>
      </div>
    </div>
  );
}
