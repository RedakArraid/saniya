import { SHIPPING_METHOD_LABELS } from './format';

export function serializeUser(user: any) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone ?? null,
    role: user.role,
    newsletterOptIn: Boolean(user.newsletterOptIn),
    createdAt: user.createdAt,
  };
}

export function serializeProductCard(product: any, defaultLowStockThreshold = 5) {
  const images = Array.isArray(product.images) ? product.images : [];
  const mainImage = images[0]?.url ?? '/images/placeholder.png';
  const customThreshold =
    product.lowStockThreshold === null || product.lowStockThreshold === undefined
      ? null
      : Number(product.lowStockThreshold);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    priceCents: product.priceCents,
    volumeMl: product.volumeMl,
    labelTagline: product.labelTagline,
    labelTarget: product.labelTarget,
    imageUrl: mainImage,
    range: product.range
      ? { slug: product.range.slug, name: product.range.name }
      : undefined,
    isBestSeller: Boolean(product.isBestSeller),
    isComingSoon: Boolean(product.isComingSoon),
    stock: product.stock,
    lowStockThreshold: customThreshold ?? defaultLowStockThreshold,
    customLowStockThreshold: customThreshold,
    ratingAvg: product.ratingAvg,
    ratingCount: product.ratingCount,
  };
}

export function serializeProductDetail(product: any, defaultLowStockThreshold = 5) {
  const card = serializeProductCard(product, defaultLowStockThreshold);
  const images = (product.images ?? []).map((img: any) => ({
    id: img.id,
    url: img.url,
    alt: img.alt,
    position: img.position,
  }));
  const needs = (product.needs ?? []).map((pn: any) => ({
    slug: pn.need.slug,
    name: pn.need.name,
  }));
  const ingredients = (product.ingredients ?? []).map((pi: any) => ({
    slug: pi.ingredient.slug,
    name: pi.ingredient.name,
    description: pi.ingredient.description,
    imageUrl: pi.ingredient.imageUrl,
  }));

  return {
    ...card,
    subtitle: product.subtitle,
    shortDescription: product.shortDescription,
    description: product.description,
    benefits: product.benefits ?? [],
    usage: product.usage,
    highlights: product.highlights ?? [],
    images,
    needs,
    ingredients,
  };
}

export function serializeOrderSummary(order: any) {
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    shippingCents: order.shippingCents,
    codFeeCents: order.codFeeCents,
    totalCents: order.totalCents,
    createdAt: order.createdAt,
    items: (order.items ?? []).map((item: any) => ({
      productId: item.productId,
      productName: item.productName,
      volumeMl: item.volumeMl,
      imageUrl: item.imageUrl,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
    })),
  };
}

export function serializeOrderDetail(order: any, shippingMethodName?: string) {
  return {
    ...serializeOrderSummary(order),
    email: order.email,
    phone: order.phone,
    shippingMethodCode: order.shippingMethodCode,
    shippingMethodName:
      shippingMethodName ||
      SHIPPING_METHOD_LABELS[order.shippingMethodCode] ||
      order.shippingMethodCode,
    shippingAddress: order.shippingAddress,
    relayPoint: order.relayPoint ?? null,
    promoCode: order.promoCode ?? null,
    trackingNumber: order.trackingNumber ?? null,
    boxtalOrderId: order.boxtalOrderId ?? null,
    boxtalOfferCode: order.boxtalOfferCode ?? null,
    boxtalLabelUrl: order.boxtalLabelUrl ?? null,
    boxtalTrackingUrl: order.boxtalTrackingUrl ?? null,
    boxtalTrackingStatus: order.boxtalTrackingStatus ?? null,
    paidAt: order.paidAt ?? null,
    shippedAt: order.shippedAt ?? null,
    deliveredAt: order.deliveredAt ?? null,
    statusHistory: (order.statusHistory ?? []).map((h: any) => ({
      status: h.status,
      note: h.note ?? null,
      createdAt: h.createdAt,
    })),
  };
}
