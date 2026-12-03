import type { OrderStatus, PaymentMethod, PaymentStatus } from './types';

export function formatPrice(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  return `${(safe / 100).toFixed(2).replace('.', ',')} €`;
}

export function formatDate(iso: string | Date, withTime = false): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'En attente de paiement',
  CONFIRMED: 'Confirmée',
  PREPARING: 'En préparation',
  SHIPPED: 'En cours de livraison',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CARD: 'Carte bancaire',
  PAYPAL: 'PayPal',
  CASH_ON_DELIVERY: 'Paiement à la livraison',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'En attente',
  PAID: 'Paiement validé',
  FAILED: 'Paiement échoué',
  REFUNDED: 'Remboursée',
};

export const CONTACT_SUBJECT_LABELS: Record<string, string> = {
  ORDER: 'Suivi de commande',
  PRODUCT: 'Question sur un produit',
  DELIVERY: 'Livraison & retours',
  PARTNERSHIP: 'Partenariat & presse',
  OTHER: 'Autre demande',
};

export const COUNTRIES = [
  { code: 'FR', label: 'France' },
  { code: 'BE', label: 'Belgique' },
  { code: 'CH', label: 'Suisse' },
  { code: 'LU', label: 'Luxembourg' },
  { code: 'DE', label: 'Allemagne' },
  { code: 'ES', label: 'Espagne' },
  { code: 'IT', label: 'Italie' },
  { code: 'CI', label: 'Côte d’Ivoire' },
];

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}
