export type UserRole = 'CUSTOMER' | 'ADMIN';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod = 'CARD' | 'PAYPAL' | 'CASH_ON_DELIVERY';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type PromoType =
  | 'PERCENT'
  | 'FIXED'
  | 'FREE_SHIPPING'
  | 'SALE_PRICE'
  | 'BUY_X_GET_Y';
export type PromoScope = 'ALL' | 'RANGE' | 'PRODUCTS';
export type CampaignAudience = 'ALL' | 'NEWSLETTER' | 'CUSTOMERS';
export type CampaignStatus = 'DRAFT' | 'SENT';
export type ContactSubject = 'ORDER' | 'PRODUCT' | 'DELIVERY' | 'PARTNERSHIP' | 'OTHER';
export type ContactStatus = 'NEW' | 'READ' | 'ARCHIVED';

export interface ApiErrorPayload {
  statusCode: number;
  message: string | string[];
  errors?: Record<string, string[]>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  role: UserRole;
  newsletterOptIn: boolean;
  createdAt: string;
}

export interface Range {
  id?: string;
  slug: string;
  name: string;
  subtitle?: string;
  tagline?: string;
  theme?: string;
  position?: number;
  count?: number;
  products?: ProductCard[];
}

export interface Need {
  id?: string;
  slug: string;
  name: string;
  count?: number;
}

export interface ProductHighlight {
  icon: string;
  label: string;
}

export interface ProductImage {
  id: string;
  url: string;
  alt: string;
  position: number;
}

export interface Ingredient {
  id?: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
}

export interface ProductVariant {
  id: string;
  name: string;
  optionType: string;
  optionValue: string;
  colorHex?: string | null;
  sku?: string | null;
  priceCents: number;
  salePriceCents?: number | null;
  effectivePriceCents: number;
  isOnSale: boolean;
  volumeMl?: number | null;
  stock: number;
  imageUrl?: string | null;
  isActive: boolean;
  position: number;
}

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  salePriceCents?: number | null;
  effectivePriceCents?: number;
  isOnSale?: boolean;
  showUnitPrice?: boolean;
  hasVariants?: boolean;
  minEffectivePriceCents?: number;
  variants?: ProductVariant[];
  volumeMl: number;
  labelTagline: string;
  labelTarget: string;
  imageUrl: string;
  range: { slug: string; name: string };
  isBestSeller: boolean;
  isComingSoon?: boolean;
  stock: number;
  lowStockThreshold?: number;
  customLowStockThreshold?: number | null;
  pendingRestockCount?: number;
  ratingAvg: number;
  ratingCount: number;
  isActive?: boolean;
  needs?: { slug: string; name: string }[];
}

export interface ProductDetail extends ProductCard {
  subtitle: string;
  shortDescription: string;
  description: string;
  benefits: string[];
  usage: string;
  highlights: ProductHighlight[];
  images: ProductImage[];
  needs: Need[];
  ingredients: Ingredient[];
}

export interface Facets {
  ranges: { slug: string; name: string; count: number }[];
  needs: { slug: string; name: string; count: number }[];
  price: { min: number; max: number };
}

export interface Review {
  id: string;
  productId?: string;
  authorName: string;
  authorAvatar?: string | null;
  rating: number;
  comment: string;
  isVerifiedPurchase?: boolean;
  isApproved?: boolean;
  isFeatured?: boolean;
  createdAt: string;
  productName?: string;
  productSlug?: string;
  product?: { id?: string; name: string; slug: string };
}

export interface FeaturedReview {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  productName: string;
  productSlug: string;
}

export interface PromoInfo {
  code: string;
  type: PromoType;
  value: number;
  label?: string;
  description?: string | null;
  isAutoApplied?: boolean;
  buyQuantity?: number | null;
  getQuantity?: number | null;
}

export interface ActiveOffer {
  id: string;
  code: string;
  description?: string | null;
  type: PromoType;
  value: number;
  buyQuantity?: number | null;
  getQuantity?: number | null;
  scope: PromoScope;
  rangeSlug?: string | null;
  rangeName?: string | null;
  productIds: string[];
  isAutoApply: boolean;
  label: string;
}

export interface CartItem {
  id?: string;
  productId: string;
  variantId?: string | null;
  variantName?: string | null;
  slug: string;
  name: string;
  imageUrl: string;
  volumeMl: number;
  originalUnitPriceCents?: number;
  unitPriceCents: number;
  isOnSale?: boolean;
  quantity: number;
  lineTotalCents: number;
  stock: number;
}

export interface Cart {
  items: CartItem[];
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  promo: PromoInfo | null;
  promoHint?: string | null;
  shippingEstimateCents: number;
  freeShippingRemainingCents: number;
  freeShippingThresholdCents: number;
  totalCents: number;
  cartToken?: string | null;
}

export interface BoxtalShippingOffer {
  code: string;
  operatorCode: string;
  carrierLabel: string;
  serviceLabel: string;
  deliveryType: 'HOME' | 'RELAY';
  network?: string;
  priceCents: number;
  priceExclTaxCents: number;
  estimatedDeliveryDate?: string | null;
  delayLabel: string;
}

export interface ShippingOffersResponse {
  source: 'boxtal' | 'fallback';
  pricingMode?: 'flat' | 'boxtal' | 'fallback';
  zone?: 'FR_METRO' | 'EUROPE' | 'WORLD';
  europePriceCents?: number;
  isFreeShipping: boolean;
  freeShippingThresholdCents: number;
  offers: BoxtalShippingOffer[];
}

export interface Quote {
  subtotalCents: number;
  discountCents: number;
  promo: PromoInfo | null;
  shippingCents: number;
  codFeeCents: number;
  totalCents: number;
  freeShippingThresholdCents: number;
  isFreeShipping: boolean;
  boxtalOfferCode?: string | null;
  boxtalOfferLabel?: string | null;
  shippingSource?: 'boxtal' | 'fallback';
  pricingMode?: 'flat' | 'boxtal' | 'fallback';
  zone?: 'FR_METRO' | 'EUROPE' | 'WORLD';
}

export interface ShippingAddress {
  firstName: string;
  lastName: string;
  line1: string;
  line2?: string | null;
  postalCode: string;
  city: string;
  country: string;
  phone: string;
}

export interface Address extends ShippingAddress {
  id: string;
  isDefault: boolean;
  createdAt?: string;
}

export interface RelayPoint {
  id: string;
  code?: string;
  name: string;
  address: string;
  postalCode: string;
  city: string;
  country?: string;
  network?: string;
  carrierLabel?: string;
  distanceMeters?: number;
  latitude?: number;
  longitude?: number;
  hours?: string;
}

export interface ShippingMethod {
  id?: string;
  code: string;
  name: string;
  delay: string;
  priceCents: number;
}

export interface OrderItemSummary {
  productId?: string | null;
  variantId?: string | null;
  variantName?: string | null;
  productName: string;
  volumeMl: number;
  imageUrl: string;
  unitPriceCents: number;
  quantity: number;
}

export interface OrderSummary {
  id: string;
  number: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  codFeeCents: number;
  totalCents: number;
  createdAt: string;
  items: OrderItemSummary[];
}

export interface OrderStatusHistoryItem {
  id?: string;
  status: OrderStatus;
  note?: string | null;
  createdAt: string;
}

export interface OrderDetail extends OrderSummary {
  email: string;
  phone: string;
  shippingMethodCode: string;
  shippingMethodName?: string;
  shippingAddress: ShippingAddress;
  relayPoint?: RelayPoint | null;
  promoCode?: string | null;
  trackingNumber?: string | null;
  boxtalOrderId?: string | null;
  boxtalOfferCode?: string | null;
  boxtalLabelUrl?: string | null;
  boxtalTrackingUrl?: string | null;
  boxtalTrackingStatus?: string | null;
  paidAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  statusHistory: OrderStatusHistoryItem[];
  guestAccessToken?: string;
}

export interface BoxtalOfferPreset {
  code: string;
  label: string;
  deliveryType: 'RELAY' | 'HOME';
  carrier: string;
}

export interface BoxtalStatus {
  configured: boolean;
  env: 'prod' | 'test';
  baseUrl: string;
  senderConfigured: boolean;
  missingSenderVars: string[];
  webhookConfigured: boolean;
  offers: BoxtalOfferPreset[];
}

export interface CreateOrderResponse {
  orderNumber: string;
  guestAccessToken: string;
  payment: {
    type: 'mock' | 'stripe' | 'paypal' | 'cod';
    clientSecret?: string;
    paypalOrderId?: string;
  };
  order: OrderDetail;
}

export interface PublicSettings {
  paymentMode: 'mock' | 'stripe';
  stripePublishableKey: string | null;
  paypalEnabled: boolean;
  googleEnabled: boolean;
  facebookEnabled: boolean;
  freeShippingThresholdCents: number;
  codFeeCents: number;
  lowStockThreshold?: number;
  contactEmail: string;
  contactPhone: string;
  contactHours: string;
  contactAddress: string;
  bannerLeftText: string;
  bannerRightText: string;
  socialLinks: {
    instagram?: string;
    tiktok?: string;
    facebook?: string;
    youtube?: string;
  };
  activeOffers?: ActiveOffer[];
}

export interface ArticleCategory {
  id: string;
  slug: string;
  name: string;
  position?: number;
}

export interface ArticleContentBlocks {
  intro?: {
    title: string;
    text: string;
    image?: string;
  };
  benefitsTitle?: string;
  benefits?: {
    icon: string;
    title: string;
    text: string;
  }[];
  stepsTitle?: string;
  steps?: string[];
  stepsImage?: string;
  skinTypesTitle?: string;
  skinTypes?: {
    label: string;
    text: string;
  }[];
  tip?: string;
  summary?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export interface ArticleSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: ArticleCategory;
  heroImage: string;
  coverImage: string;
  excerpt: string;
  isPublished?: boolean;
  publishedAt: string;
}

export interface ArticleDetail extends ArticleSummary {
  content: ArticleContentBlocks | string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  position: number;
  showOnContact: boolean;
}

export interface StaticPage {
  slug: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface SearchResponse {
  products: ProductCard[];
  articles: ArticleSummary[];
}

export interface AdminStats {
  revenueCents: number;
  ordersCount: number;
  averageOrderCents: number;
  customersCount: number;
  pendingMessagesCount: number;
  pendingRestockRequestsCount?: number;
  defaultLowStockThreshold?: number;
  lowStockProducts: ProductCard[];
  topProducts: {
    productId: string;
    name: string;
    salesCount: number;
    revenueCents: number;
    stock: number;
    imageUrl?: string;
  }[];
  recentOrders: OrderSummary[];
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: ContactSubject;
  message: string;
  status: ContactStatus;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

export interface PromoCodeAdmin {
  id: string;
  code: string;
  description?: string | null;
  type: PromoType;
  value: number;
  buyQuantity?: number | null;
  getQuantity?: number | null;
  scope?: PromoScope;
  rangeId?: string | null;
  range?: { id: string; slug: string; name: string } | null;
  productIds?: string[];
  isAutoApply?: boolean;
  showBanner?: boolean;
  minSubtotalCents: number;
  startsAt?: string | null;
  endsAt?: string | null;
  maxUses?: number | null;
  maxUsesPerCustomer?: number | null;
  usedCount: number;
  isActive: boolean;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  subject: string;
  headline: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  promoCode?: string | null;
  audience: CampaignAudience;
  status: CampaignStatus;
  sentCount: number;
  sentAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCampaignsResponse {
  campaigns: MarketingCampaign[];
  audienceStats: {
    newsletterCount: number;
    customersCount: number;
    totalUniqueCount: number;
  };
}

export interface AdminRestockProductSummary {
  id: string;
  slug: string;
  name: string;
  imageUrl: string;
  stock: number;
  isComingSoon: boolean;
  isActive: boolean;
  lowStockThreshold: number;
  customLowStockThreshold: number | null;
  pendingCount: number;
  notifiedCount: number;
  totalCount: number;
  lastRequestAt: string | null;
}

export interface AdminRestockRequestItem {
  id: string;
  productId: string;
  email: string;
  customerName: string | null;
  notifiedAt: string | null;
  createdAt: string;
  product: {
    id: string;
    slug: string;
    name: string;
    imageUrl: string;
    stock: number;
    isComingSoon: boolean;
    isActive: boolean;
  };
}

export interface AdminRestockOverview {
  defaultLowStockThreshold: number;
  lowStockProducts: ProductCard[];
  productsSummary: AdminRestockProductSummary[];
  requests: AdminRestockRequestItem[];
}
