'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Heart,
  Leaf,
  Lock,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
  Waves,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { formatDate, formatPrice, cn } from '@/lib/format';
import { getProductAccent } from '@/lib/product-colors';
import { useStore } from '@/components/providers/StoreContext';
import type {
  PaginatedResponse,
  ProductCard as ProductCardType,
  ProductDetail,
  Review,
} from '@/lib/types';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { StarRating } from '@/components/ui/StarRating';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { ProductCarousel } from '@/components/ui/ProductCarousel';
import { findProductOffer } from '@/components/ui/ProductCard';

function HighlightIcon({ name }: { name: string }) {
  const cls = 'h-6 w-6 text-brown/85';
  switch (name) {
    case 'droplet':
      return <Droplet className={cls} strokeWidth={1.5} />;
    case 'leaf':
      return <Leaf className={cls} strokeWidth={1.5} />;
    case 'sparkles':
      return <Sparkles className={cls} strokeWidth={1.5} />;
    case 'shield':
      return <Shield className={cls} strokeWidth={1.5} />;
    case 'heart':
      return <Heart className={cls} strokeWidth={1.5} />;
    case 'waves':
      return <Waves className={cls} strokeWidth={1.5} />;
    default:
      return <Sparkles className={cls} strokeWidth={1.5} />;
  }
}

type TabKey = 'description' | 'benefits' | 'ingredients' | 'usage' | 'reviews';

export function ProductDetailClient({
  product,
  relatedProducts,
  initialReviews,
}: {
  product: ProductDetail;
  relatedProducts: ProductCardType[];
  initialReviews: PaginatedResponse<Review> | null;
}) {
  const router = useRouter();
  const { user, settings, cart, addToCart, openCartDrawer, isFavorite, toggleFavorite } = useStore();
  const queryClient = useQueryClient();

  const galleryImages = useMemo(() => {
    const imgs = product.images?.length
      ? [...product.images].sort((a, b) => a.position - b.position)
      : [{ id: 'main', url: product.imageUrl, alt: product.name, position: 0 }];
    return imgs;
  }, [product]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('description');
  const [reviewPage, setReviewPage] = useState(1);

  // Review submission state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Restock / availability alert state
  const [alertEmail, setAlertEmail] = useState('');
  const [alertName, setAlertName] = useState('');
  const [submittingAlert, setSubmittingAlert] = useState(false);
  const [alertResult, setAlertResult] = useState<{
    message: string;
    alreadySubscribed?: boolean;
  } | null>(null);

  useEffect(() => {
    if (user?.email && !alertEmail) {
      setAlertEmail(user.email);
    }
    const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
    if (fullName && !alertName) {
      setAlertName(fullName);
    }
  }, [user, alertEmail, alertName]);

  const activeVariants = useMemo(
    () => (product.variants ?? []).filter((v) => v.isActive !== false),
    [product.variants],
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(() => {
    const inStock = activeVariants.find((v) => v.stock > 0);
    return (inStock ?? activeVariants[0])?.id ?? null;
  });
  const selectedVariant = useMemo(
    () => activeVariants.find((v) => v.id === selectedVariantId) ?? null,
    [activeVariants, selectedVariantId],
  );
  const variantsByType = useMemo(() => {
    const map = new Map<string, typeof activeVariants>();
    for (const v of activeVariants) {
      const key = v.optionType || 'Option';
      const arr = map.get(key) ?? [];
      arr.push(v);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [activeVariants]);

  const fav = isFavorite(product.id);
  const comingSoon = Boolean(product.isComingSoon);
  const displayPriceCents = selectedVariant ? selectedVariant.priceCents : product.priceCents;
  const displaySalePriceCents = selectedVariant
    ? selectedVariant.salePriceCents
    : product.salePriceCents;
  const displayEffectivePriceCents =
    displaySalePriceCents !== null &&
    displaySalePriceCents !== undefined &&
    displaySalePriceCents >= 0 &&
    displaySalePriceCents < displayPriceCents
      ? displaySalePriceCents
      : displayPriceCents;
  const displayIsOnSale = displayEffectivePriceCents < displayPriceCents;
  const displaySalePct = displayIsOnSale
    ? Math.max(1, Math.round(((displayPriceCents - displayEffectivePriceCents) / displayPriceCents) * 100))
    : 0;
  const displayVolumeMl = selectedVariant?.volumeMl ?? product.volumeMl;
  const displayStock = selectedVariant ? selectedVariant.stock : product.stock;
  const outOfStock = !comingSoon && displayStock <= 0;
  const unavailable = comingSoon || outOfStock;
  const threshold = product.lowStockThreshold ?? settings.lowStockThreshold ?? 5;
  const lowStock = !unavailable && displayStock > 0 && displayStock <= threshold;
  const encodedSlug = encodeURIComponent(product.slug);
  const activeOffer = findProductOffer(settings.activeOffers, product);
  const unitPricePer100Ml =
    product.showUnitPrice && displayVolumeMl > 0
      ? Math.round((displayEffectivePriceCents / displayVolumeMl) * 100)
      : null;
  const unitPricePerLiter =
    product.showUnitPrice && displayVolumeMl > 0
      ? Math.round((displayEffectivePriceCents / displayVolumeMl) * 1000)
      : null;

  const reviewsQuery = useQuery({
    queryKey: ['product-reviews', product.slug, reviewPage],
    queryFn: () =>
      apiClient.get<PaginatedResponse<Review>>(
        `/api/products/${encodedSlug}/reviews?page=${reviewPage}&limit=5`,
      ),
    initialData: reviewPage === 1 && initialReviews ? initialReviews : undefined,
    staleTime: 20_000,
  });

  const handleAdd = async () => {
    if (unavailable || adding || buyingNow) return;
    setAdding(true);
    try {
      await addToCart(product.id, quantity, {
        variantId: selectedVariant?.id,
      });
    } finally {
      setAdding(false);
    }
  };

  const handleBuyNow = async () => {
    if (unavailable || adding || buyingNow) return;
    setBuyingNow(true);
    try {
      await addToCart(product.id, quantity, {
        openDrawer: false,
        variantId: selectedVariant?.id,
      });
      router.push('/commande');
    } finally {
      setBuyingNow(false);
    }
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertEmail.trim()) {
      toast.error('Veuillez saisir votre adresse e-mail.');
      return;
    }
    setSubmittingAlert(true);
    try {
      const res = await apiClient.post<{
        ok: boolean;
        alreadySubscribed?: boolean;
        message: string;
      }>(`/api/products/${encodedSlug}/restock-request`, {
        email: alertEmail.trim(),
        ...(alertName.trim() ? { customerName: alertName.trim() } : {}),
      });
      setAlertResult({
        message: res.message,
        alreadySubscribed: res.alreadySubscribed,
      });
      toast.success(res.message);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer votre demande pour le moment.",
      );
    } finally {
      setSubmittingAlert(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      toast.error('Veuillez saisir votre avis.');
      return;
    }
    setSubmittingReview(true);
    try {
      await apiClient.post(`/api/products/${encodedSlug}/reviews`, {
        rating,
        comment: comment.trim(),
      });
      toast.success('Merci pour votre avis !');
      setComment('');
      setRating(5);
      await queryClient.invalidateQueries({ queryKey: ['product-reviews', product.slug] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible de publier votre avis.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const rangeBadgeBg =
    product.range.slug === 'corps'
      ? 'bg-pink-range'
      : product.range.slug === 'cheveux'
        ? 'bg-yellow-range'
        : 'bg-green-pale';
  const accent = getProductAccent(product.slug, product.range?.slug);

  const currentImg = galleryImages[activeImageIdx] ?? galleryImages[0];
  const isPackshot = (url: string) => url.startsWith('/uploads/products/');
  const isEditorial = (url: string) => url.startsWith('/images/editorial/');
  const reviewsData = reviewsQuery.data;
  const totalReviewPages = reviewsData ? Math.max(1, Math.ceil(reviewsData.total / reviewsData.limit)) : 1;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-2 sm:px-6 lg:pb-12">
      {/* Main Product Grid */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-5">
          <div
            className={cn(
              'relative aspect-square overflow-hidden rounded-2xl border border-border/80 shadow-sm',
              isPackshot(currentImg.url) ? 'bg-[#FBEBEC]' : 'bg-offwhite',
            )}
          >
            <img
              src={currentImg.url}
              alt={currentImg.alt || `${product.name} — vue ${activeImageIdx + 1}`}
              className={cn(
                'h-full w-full',
                isPackshot(currentImg.url)
                  ? 'object-contain p-4'
                  : isEditorial(currentImg.url)
                    ? 'object-cover'
                    : 'object-contain p-3',
              )}
            />

            <button
              type="button"
              aria-label={
                fav
                  ? `Retirer ${product.name} des favoris`
                  : `Ajouter ${product.name} aux favoris`
              }
              aria-pressed={fav}
              onClick={() => toggleFavorite(product.id, product.name)}
              className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-cream/95 text-brown shadow-sm transition hover:scale-105"
            >
              <Heart className={cn('h-5 w-5', fav ? 'fill-brown text-brown' : 'text-brown')} strokeWidth={1.5} />
            </button>

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Image précédente"
                  onClick={() =>
                    setActiveImageIdx((i) => (i - 1 + galleryImages.length) % galleryImages.length)
                  }
                  className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-offwhite/95 text-brown shadow-sm hover:bg-beige"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  aria-label="Image suivante"
                  onClick={() => setActiveImageIdx((i) => (i + 1) % galleryImages.length)}
                  className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-offwhite/95 text-brown shadow-sm hover:bg-beige"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2.5">
              {galleryImages.slice(0, 5).map((img, idx) => (
                <button
                  key={img.id || idx}
                  type="button"
                  aria-label={`Afficher la photo ${idx + 1} de ${product.name}`}
                  aria-current={idx === activeImageIdx ? 'true' : undefined}
                  onClick={() => setActiveImageIdx(idx)}
                  className={cn(
                    'aspect-square overflow-hidden rounded-xl border transition',
                    isPackshot(img.url) ? 'bg-[#FBEBEC] p-1' : 'bg-offwhite p-0.5',
                    idx === activeImageIdx
                      ? 'border-2 border-green shadow-sm'
                      : 'border-border/70 opacity-80 hover:opacity-100',
                  )}
                >
                  <img
                    src={img.url}
                    alt={img.alt || `${product.name} — miniature ${idx + 1}`}
                    className={cn(
                      'h-full w-full rounded-lg',
                      isPackshot(img.url) ? 'object-contain' : 'object-cover',
                    )}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="lg:col-span-5">
          <Link
            href={`/boutique/${product.range.slug}`}
            className={`inline-flex items-center gap-2 rounded-full ${rangeBadgeBg} border border-border/60 px-3.5 py-1 text-xs font-medium text-brown`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full border border-brown/15"
              style={{ backgroundColor: accent }}
            />
            <span>{product.range.name}</span>
          </Link>

          <h1 className="mt-3 font-serif text-3xl font-semibold text-brown sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-1.5 text-sm font-normal text-cocoa sm:text-base">{product.subtitle}</p>

          <button
            type="button"
            onClick={() => {
              setActiveTab('reviews');
              document.getElementById('product-tabs')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="mt-3 inline-flex items-center hover:opacity-80"
          >
            <StarRating rating={product.ratingAvg} count={product.ratingCount} size="md" />
          </button>

          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            {displayIsOnSale ? (
              <>
                <span className="text-3xl font-semibold text-green-dark">
                  {formatPrice(displayEffectivePriceCents)}
                </span>
                <span className="text-lg text-cocoa line-through">
                  {formatPrice(displayPriceCents)}
                </span>
                <span className="rounded-full bg-cocoa px-2.5 py-0.5 text-xs font-semibold text-white">
                  -{displaySalePct} %
                </span>
              </>
            ) : (
              <span className="text-3xl font-semibold text-brown">
                {formatPrice(displayPriceCents)}
              </span>
            )}
            {comingSoon ? (
              <span className="rounded-full border border-caramel/50 bg-beige px-3 py-1 text-xs font-medium text-brown">
                Bientôt disponible
              </span>
            ) : outOfStock ? (
              <span className="rounded-full bg-pink-range px-3 py-1 text-xs font-medium text-red-800">
                Rupture de stock
              </span>
            ) : lowStock ? (
              <span className="rounded-full bg-yellow-range px-3 py-1 text-xs font-medium text-brown">
                Plus que {displayStock} en stock
              </span>
            ) : null}
          </div>

          {unitPricePer100Ml !== null && unitPricePerLiter !== null && (
            <p className="mt-1 text-xs text-cocoa">
              Soit {formatPrice(unitPricePer100Ml)} / 100 ml ({formatPrice(unitPricePerLiter)} / L)
            </p>
          )}

          <p className="mt-2 text-sm text-cocoa">Contenance : {displayVolumeMl} ml</p>

          {/* Variant Selector */}
          {variantsByType.length > 0 && (
            <div className="mt-4 space-y-3">
              {variantsByType.map(([optionType, vars]) => (
                <div key={optionType}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brown">
                    {optionType}
                    {selectedVariant?.optionType === optionType && (
                      <span className="ml-1.5 font-normal normal-case text-cocoa">
                        : {selectedVariant.optionValue}
                      </span>
                    )}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {vars.map((v) => {
                      const active = v.id === selectedVariant?.id;
                      const soldOut = v.stock <= 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariantId(v.id);
                            setQuantity(1);
                          }}
                          className={cn(
                            'inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition',
                            active
                              ? 'border-2 border-green bg-green-pale/70 text-brown shadow-sm'
                              : 'border-border bg-offwhite text-brown hover:border-brown/50',
                            soldOut && 'opacity-55',
                          )}
                        >
                          {v.colorHex && (
                            <span
                              aria-hidden="true"
                              className="h-4 w-4 rounded-full border border-brown/25 shadow-inner"
                              style={{ backgroundColor: v.colorHex }}
                            />
                          )}
                          <span>{v.optionValue}</span>
                          {soldOut && <span className="text-[10px] text-red-700">(Épuisé)</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeOffer && !unavailable && (
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-sage/60 bg-green-pale/80 px-3.5 py-2.5 text-xs text-green-dark">
              <Tag className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <div>
                <p className="font-semibold">Offre en cours : {activeOffer.label}</p>
                <p className="mt-0.5 text-brown/80">
                  {activeOffer.isAutoApply
                    ? 'Appliquée automatiquement dans votre panier.'
                    : `Utilisez le code ${activeOffer.code} dans votre panier.`}
                  {activeOffer.description ? ` — ${activeOffer.description}` : ''}
                </p>
              </div>
            </div>
          )}

          {!unavailable && (
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <QuantityStepper
                value={quantity}
                min={1}
                max={Math.max(1, displayStock)}
                disabled={unavailable}
                onChange={setQuantity}
              />
            </div>
          )}

          <div className="mt-5 space-y-3">
            {unavailable ? (
              <div
                id="alerte-dispo"
                className="scroll-mt-24 rounded-2xl border border-caramel/40 bg-beige/60 p-5 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-offwhite text-brown shadow-sm">
                    <Bell className="h-4 w-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-brown">
                      {comingSoon
                        ? 'Bientôt disponible'
                        : 'Produit momentanément épuisé'}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-cocoa sm:text-sm">
                      {comingSoon
                        ? 'Laissez votre e-mail pour être prévenu(e) en avant-première dès la mise en vente.'
                        : 'Demandez le retour en stock : nous vous enverrons un e-mail dès son réapprovisionnement.'}
                    </p>
                  </div>
                </div>

                {alertResult ? (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sage/60 bg-green-pale px-4 py-3 text-sm text-green-dark">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.5} />
                    <span>{alertResult.message}</span>
                  </div>
                ) : (
                  <form onSubmit={handleRestockSubmit} className="mt-4 space-y-3">
                    <div>
                      <label
                        htmlFor="restock-email"
                        className="block text-xs font-semibold text-brown"
                      >
                        Adresse e-mail *
                      </label>
                      <input
                        id="restock-email"
                        type="email"
                        required
                        value={alertEmail}
                        onChange={(e) => setAlertEmail(e.target.value)}
                        placeholder="votre@email.com"
                        className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="restock-name"
                        className="block text-xs font-semibold text-brown"
                      >
                        Prénom ou nom (optionnel)
                      </label>
                      <input
                        id="restock-name"
                        type="text"
                        maxLength={120}
                        value={alertName}
                        onChange={(e) => setAlertName(e.target.value)}
                        placeholder="Votre prénom"
                        className="mt-1 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingAlert}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-green px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark disabled:opacity-60"
                    >
                      <Bell className="h-4 w-4" strokeWidth={1.5} />
                      <span>
                        {submittingAlert
                          ? 'Enregistrement...'
                          : comingSoon
                            ? 'Me prévenir de la sortie'
                            : 'Demander le retour en stock'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={adding || buyingNow}
                  onClick={handleAdd}
                  className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-green px-6 py-3.5 text-sm font-medium text-white shadow-sm transition hover:bg-green-dark disabled:cursor-not-allowed disabled:bg-border disabled:text-brown/50 sm:text-base"
                >
                  <ShoppingCart className="h-5 w-5" strokeWidth={1.5} />
                  <span>{adding ? 'Ajout en cours...' : 'Ajouter au panier'}</span>
                </button>

                <button
                  type="button"
                  disabled={adding || buyingNow}
                  onClick={handleBuyNow}
                  className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-brown px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-brown-dark disabled:cursor-not-allowed disabled:bg-border disabled:text-brown/50 sm:text-base"
                >
                  <Lock className="h-4 w-4" strokeWidth={1.5} />
                  <span>{buyingNow ? 'Redirection...' : 'Acheter maintenant'}</span>
                </button>
              </>
            )}

            {cart && cart.itemCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sage/60 bg-green-pale/70 px-4 py-2.5 text-xs">
                <button
                  type="button"
                  onClick={openCartDrawer}
                  className="inline-flex items-center gap-1.5 font-semibold text-green-dark hover:underline"
                >
                  <ShoppingBag className="h-4 w-4" strokeWidth={1.5} />
                  <span>
                    Voir mon panier ({cart.itemCount} article{cart.itemCount > 1 ? 's' : ''} ·{' '}
                    {formatPrice(cart.subtotalCents)})
                  </span>
                </button>
                <Link
                  href="/commande"
                  className="font-semibold text-brown underline-offset-2 hover:text-green hover:underline"
                >
                  Payer →
                </Link>
              </div>
            )}

            <button
              type="button"
              aria-pressed={fav}
              onClick={() => toggleFavorite(product.id, product.name)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-offwhite px-6 py-2.5 text-sm font-medium text-brown transition hover:bg-beige"
            >
              <Heart className={cn('h-4 w-4', fav && 'fill-brown text-brown')} strokeWidth={1.5} />
              <span>{fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}</span>
            </button>
          </div>
        </div>

        {/* Right Highlights Column */}
        <div className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border/80 bg-beige/40 p-4 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-border/70">
            {(product.highlights ?? []).slice(0, 4).map((hl, idx) => (
              <div
                key={`${hl.label}-${idx}`}
                className="flex flex-col items-center gap-2 py-2.5 text-center lg:py-4 lg:first:pt-2 lg:last:pb-2"
              >
                <HighlightIcon name={hl.icon} />
                <span className="text-xs font-medium leading-snug text-brown">{hl.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div id="product-tabs" className="mt-12">
        <div
          role="tablist"
          aria-label="Informations produit"
          className="flex overflow-x-auto border-b border-border"
        >
          {[
            { key: 'description' as TabKey, label: 'Description' },
            { key: 'benefits' as TabKey, label: 'Bienfaits' },
            { key: 'ingredients' as TabKey, label: 'Ingrédients' },
            { key: 'usage' as TabKey, label: "Mode d'emploi" },
            { key: 'reviews' as TabKey, label: `Avis (${reviewsData?.total ?? product.ratingCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'relative whitespace-nowrap px-3.5 py-3 text-sm font-medium transition sm:px-7 sm:text-[15px]',
                activeTab === tab.key
                  ? 'font-semibold text-brown'
                  : 'text-brown/65 hover:text-brown',
              )}
            >
              {tab.label}
              {activeTab === tab.key && (
                <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-green" />
              )}
            </button>
          ))}
        </div>

        <div className="pt-7">
          {activeTab === 'description' && (
            <div className="space-y-8">
              <div className="grid gap-8 md:grid-cols-12">
                <div className="md:col-span-7">
                  <h2 className="font-serif text-xl font-semibold text-brown sm:text-2xl">
                    Description
                  </h2>
                  <p className="mt-3 text-sm font-normal leading-relaxed text-brown/90 sm:text-[15px]">
                    {product.description}
                  </p>
                </div>

                <div className="md:col-span-5">
                  <ul className="space-y-3">
                    {product.benefits.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-brown">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green" strokeWidth={1.5} />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid gap-8 md:grid-cols-12">
                <div className="md:col-span-7">
                  <h3 className="font-serif text-xl font-semibold text-brown">
                    Ingrédients clés
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {product.ingredients.map((ing) => (
                      <div key={ing.slug} className="text-center">
                        <div className="mx-auto mb-2.5 h-24 w-28 overflow-hidden rounded-2xl border border-border/80 bg-offwhite p-1.5 shadow-sm">
                          <img
                            src={ing.imageUrl}
                            alt={`${ing.name} — ingrédient naturel`}
                            className="h-full w-full rounded-xl object-cover"
                          />
                        </div>
                        <p className="text-sm font-semibold text-brown">{ing.name}</p>
                        <p className="mt-0.5 text-xs font-normal text-cocoa">{ing.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-5">
                  <div className="rounded-2xl border border-sage/50 bg-green-pale p-6">
                    <div className="flex items-center gap-3">
                      <CalendarCheck className="h-6 w-6 text-green-dark" strokeWidth={1.5} />
                      <h3 className="font-serif text-xl font-semibold text-brown">
                        Mode d’emploi
                      </h3>
                    </div>
                    <p className="mt-3 text-sm font-normal leading-relaxed text-brown/90">
                      {product.usage}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'benefits' && (
            <div className="rounded-2xl border border-border/80 bg-offwhite p-6">
              <h2 className="font-serif text-xl font-semibold text-brown">
                Les bienfaits de {product.name}
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {product.benefits.map((b, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-brown">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green" strokeWidth={1.5} />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === 'ingredients' && (
            <div className="grid gap-5 sm:grid-cols-3">
              {product.ingredients.map((ing) => (
                <div
                  key={ing.slug}
                  className="rounded-2xl border border-border/80 bg-offwhite p-5 text-center shadow-sm"
                >
                  <img
                    src={ing.imageUrl}
                    alt={`${ing.name} — ingrédient naturel`}
                    className="mx-auto mb-3 h-28 w-32 rounded-xl object-cover"
                  />
                  <h3 className="font-serif text-lg font-semibold text-brown">{ing.name}</h3>
                  <p className="mt-1 text-sm font-normal text-cocoa">{ing.description}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'usage' && (
            <div className="rounded-2xl border border-sage/50 bg-green-pale p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <CalendarCheck className="h-6 w-6 text-green-dark" strokeWidth={1.5} />
                <h2 className="font-serif text-xl font-semibold text-brown">
                  Conseils d’utilisation
                </h2>
              </div>
              <p className="mt-3 max-w-3xl text-sm font-normal leading-relaxed text-brown/90 sm:text-base">
                {product.usage}
              </p>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                {reviewsQuery.isLoading ? (
                  <p className="text-sm text-cocoa">Chargement des avis...</p>
                ) : !reviewsData?.items.length ? (
                  <p className="rounded-2xl border border-border/80 bg-offwhite p-6 text-sm text-cocoa">
                    Aucun avis pour le moment. Soyez la première personne à donner votre avis !
                  </p>
                ) : (
                  <>
                    {reviewsData.items.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-2xl border border-border/80 bg-offwhite p-5 shadow-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-semibold text-brown">{rev.authorName}</span>
                            {rev.isVerifiedPurchase && (
                              <span className="rounded-full bg-green-pale px-2.5 py-0.5 text-[11px] font-medium text-green-dark">
                                Achat vérifié
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-cocoa">{formatDate(rev.createdAt)}</span>
                        </div>
                        <div className="mt-1.5">
                          <StarRating rating={rev.rating} />
                        </div>
                        <p className="mt-2.5 text-sm font-normal leading-relaxed text-brown/90">
                          {rev.comment}
                        </p>
                      </div>
                    ))}

                    {totalReviewPages > 1 && (
                      <div className="flex items-center justify-center gap-2 pt-2">
                        <button
                          type="button"
                          disabled={reviewPage <= 1}
                          onClick={() => setReviewPage((p) => p - 1)}
                          className="rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown disabled:opacity-40"
                        >
                          Précédent
                        </button>
                        <span className="text-xs text-cocoa">
                          Page {reviewPage} / {totalReviewPages}
                        </span>
                        <button
                          type="button"
                          disabled={reviewPage >= totalReviewPages}
                          onClick={() => setReviewPage((p) => p + 1)}
                          className="rounded-lg border border-border bg-offwhite px-4 py-1.5 text-xs font-medium text-brown disabled:opacity-40"
                        >
                          Suivant
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-border/80 bg-beige/40 p-6">
                  <h3 className="font-serif text-xl font-semibold text-brown">
                    Laisser un avis
                  </h3>
                  {!user ? (
                    <div className="mt-3 text-sm text-cocoa">
                      <p>Connectez-vous pour partager votre expérience avec ce soin.</p>
                      <Link
                        href={`/compte/connexion?next=/produit/${encodedSlug}`}
                        className="mt-4 inline-flex rounded-lg bg-green px-5 py-2 text-xs font-medium text-white hover:bg-green-dark"
                      >
                        Se connecter
                      </Link>
                    </div>
                  ) : (
                    <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-brown">Note</label>
                        <div className="mt-1.5 flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setRating(s)}
                              aria-label={`Noter ${s} sur 5 étoiles`}
                              aria-pressed={rating === s}
                              className="p-0.5"
                            >
                              <Star
                                strokeWidth={1.5}
                                className={cn(
                                  'h-6 w-6',
                                  s <= rating
                                    ? 'fill-caramel text-caramel'
                                    : 'fill-offwhite text-border',
                                )}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="review-comment"
                          className="block text-xs font-semibold text-brown"
                        >
                          Votre commentaire
                        </label>
                        <textarea
                          id="review-comment"
                          rows={4}
                          required
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Partagez votre ressenti sur la texture, le parfum et les résultats..."
                          className="mt-1.5 w-full rounded-xl border border-border bg-offwhite px-3.5 py-2.5 text-sm text-brown focus:border-green focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="w-full rounded-lg bg-green px-5 py-2.5 text-sm font-medium text-white hover:bg-green-dark disabled:opacity-60"
                      >
                        {submittingReview ? 'Envoi...' : 'Publier mon avis'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Vous aimerez aussi */}
      {relatedProducts.length > 0 && (
        <section className="mt-14">
          <SectionTitle className="mb-8">Vous aimerez aussi</SectionTitle>
          <ProductCarousel products={relatedProducts} />
        </section>
      )}

      {/* Mobile Sticky Purchase Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-offwhite/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-cocoa">{product.name}</p>
            <p className="text-base font-bold text-brown">
              {formatPrice(displayEffectivePriceCents * quantity)}
            </p>
          </div>
          {unavailable ? (
            <button
              type="button"
              onClick={() =>
                document.getElementById('alerte-dispo')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brown px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-brown-dark"
            >
              <Bell className="h-4 w-4" strokeWidth={1.5} />
              <span>{comingSoon ? 'Me prévenir' : 'Demander le retour'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={adding || buyingNow}
                onClick={handleAdd}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-green px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-green-dark disabled:cursor-not-allowed disabled:bg-border disabled:text-brown/50"
              >
                <ShoppingCart className="h-4 w-4" strokeWidth={1.5} />
                <span>{adding ? '...' : 'Panier'}</span>
              </button>
              <button
                type="button"
                disabled={adding || buyingNow}
                onClick={handleBuyNow}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brown px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-brown-dark disabled:cursor-not-allowed disabled:bg-border disabled:text-brown/50"
              >
                <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{buyingNow ? '...' : 'Acheter'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
