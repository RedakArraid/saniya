export function formatPriceCents(cents: number): string {
  const euros = (cents / 100).toFixed(2).replace('.', ',');
  return `${euros} €`;
}

export function formatDateFr(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeFr(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export const SHIPPING_METHOD_LABELS: Record<string, string> = {
  HOME: 'Livraison à domicile (2 à 5 jours ouvrés)',
  RELAY: 'Livraison en point relais (2 à 4 jours ouvrés)',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD: 'Carte bancaire',
  PAYPAL: 'PayPal',
  CASH_ON_DELIVERY: 'Paiement à la livraison',
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'En attente de paiement',
  CONFIRMED: 'Confirmée',
  PREPARING: 'En préparation',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
};

export function getEffectivePriceCents(
  priceCents: number,
  salePriceCents?: number | null,
): number {
  if (
    salePriceCents !== null &&
    salePriceCents !== undefined &&
    salePriceCents >= 0 &&
    salePriceCents < priceCents
  ) {
    return salePriceCents;
  }
  return priceCents;
}

export function formatPromoLabel(promo: {
  type: string;
  value: number;
  buyQuantity?: number | null;
  getQuantity?: number | null;
}): string {
  switch (promo.type) {
    case 'PERCENT':
      return `-${promo.value} %`;
    case 'FIXED':
      return `-${formatPriceCents(promo.value)}`;
    case 'FREE_SHIPPING':
      return 'Livraison offerte';
    case 'SALE_PRICE':
      return `Prix promo ${formatPriceCents(promo.value)}`;
    case 'BUY_X_GET_Y': {
      const x = Math.max(1, promo.buyQuantity ?? 1);
      const y = Math.max(1, promo.getQuantity ?? 1);
      return `${x} acheté${x > 1 ? 's' : ''}, ${y} offert${y > 1 ? 's' : ''}`;
    }
    default:
      return 'Promotion';
  }
}

export function resolvePaymentMode(config: {
  get<T = string>(key: string): T | undefined;
}): string {
  const raw = (config.get<string>('PAYMENT_MODE') || 'mock')
    .trim()
    .toLowerCase();
  const hasStripeKeys = Boolean(
    config.get<string>('STRIPE_SECRET_KEY')?.trim() &&
      config.get<string>('STRIPE_PUBLISHABLE_KEY')?.trim(),
  );
  return raw === 'auto' ? (hasStripeKeys ? 'stripe' : 'mock') : raw;
}
