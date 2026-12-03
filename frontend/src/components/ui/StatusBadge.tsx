import React from 'react';
import { Check, Clock, Package, Truck, XCircle } from 'lucide-react';
import { ORDER_STATUS_LABELS, cn } from '@/lib/format';
import type { OrderStatus } from '@/lib/types';

export function StatusBadge({ status }: { status: OrderStatus }) {
  const config: Record<
    OrderStatus,
    { bg: string; text: string; icon: React.ReactNode }
  > = {
    PENDING_PAYMENT: {
      bg: 'bg-yellow-range',
      text: 'text-brown',
      icon: <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />,
    },
    CONFIRMED: {
      bg: 'bg-green-pale',
      text: 'text-green-dark',
      icon: <Check className="h-3.5 w-3.5" strokeWidth={1.5} />,
    },
    PREPARING: {
      bg: 'bg-beige',
      text: 'text-brown',
      icon: <Package className="h-3.5 w-3.5" strokeWidth={1.5} />,
    },
    SHIPPED: {
      bg: 'bg-green-pale',
      text: 'text-green-dark',
      icon: <Truck className="h-3.5 w-3.5" strokeWidth={1.5} />,
    },
    DELIVERED: {
      bg: 'bg-green-pale border border-sage/50',
      text: 'text-green-dark',
      icon: <Check className="h-3.5 w-3.5" strokeWidth={1.5} />,
    },
    CANCELLED: {
      bg: 'bg-pink-range',
      text: 'text-red-800',
      icon: <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />,
    },
  };

  const style = config[status] ?? config.CONFIRMED;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
        style.bg,
        style.text,
      )}
    >
      {style.icon}
      <span>{ORDER_STATUS_LABELS[status] ?? status}</span>
    </span>
  );
}
