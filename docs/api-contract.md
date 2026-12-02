# Contrat d'API — Saniya Beauty

Préfixe global : `/api` (ex. via Nginx sur `http://localhost:8088/api/...` ou en SSR via `http://backend:4000/api/...`).
Tous les montants monétaires sont exprimés en **centimes** (entiers, EUR).
Authentification par cookies httpOnly (`sb_access`, `sb_refresh`) ; panier invité par cookie `cart_token`.

---

## 1. Conventions communes

### Erreurs HTTP
```json
{
  "statusCode": 400,
  "message": "Message d'erreur en français",
  "errors": {
    "email": ["Adresse e-mail invalide"]
  }
}
```

### Pagination
```json
{
  "items": [],
  "total": 9,
  "page": 1,
  "limit": 12
}
```

---

## 2. Schémas JSON de référence

### `User` (`/api/auth/me`, `/api/me`)
```json
{
  "id": "cm...",
  "email": "marie.kouadio@email.com",
  "firstName": "Marie",
  "lastName": "Kouadio",
  "phone": "06 00 00 00 00",
  "role": "CUSTOMER",
  "newsletterOptIn": true,
  "createdAt": "2026-01-01T10:00:00.000Z"
}
```

### `ProductCard`
```json
{
  "id": "cm...",
  "slug": "chantilly-de-mangue",
  "name": "Chantilly de Mangue",
  "priceCents": 1890,
  "volumeMl": 200,
  "labelTagline": "Hydrate en profondeur",
  "labelTarget": "Cheveux secs et cassants",
  "imageUrl": "/uploads/products/mangue.png",
  "range": { "slug": "cheveux", "name": "Gamme Cheveux" },
  "isBestSeller": true,
  "stock": 100,
  "ratingAvg": 4.8,
  "ratingCount": 24
}
```

### `ProductDetail` (étend `ProductCard`)
```json
{
  "id": "cm...",
  "slug": "chantilly-de-mangue",
  "name": "Chantilly de Mangue",
  "subtitle": "Soin capillaire enrichi à l'huile de ricin",
  "priceCents": 1890,
  "volumeMl": 200,
  "labelTagline": "Hydrate en profondeur",
  "labelTarget": "Cheveux secs et cassants",
  "shortDescription": "...",
  "description": "...",
  "benefits": ["Hydrate en profondeur", "Renforce et nourrit les cheveux"],
  "usage": "...",
  "highlights": [
    { "icon": "droplet", "label": "Hydrate intensément" }
  ],
  "imageUrl": "/uploads/products/mangue.png",
  "images": [
    { "id": "cm...", "url": "/uploads/products/mangue.png", "alt": "Chantilly de Mangue", "position": 0 }
  ],
  "range": { "slug": "cheveux", "name": "Gamme Cheveux" },
  "needs": [{ "slug": "hydratation", "name": "Hydratation" }],
  "ingredients": [
    { "slug": "beurre-de-mangue", "name": "Beurre de mangue", "description": "Nourrit et assouplit", "imageUrl": "/uploads/ingredients/mangue.png" }
  ],
  "isBestSeller": true,
  "stock": 100,
  "ratingAvg": 4.8,
  "ratingCount": 24
}
```

### `Facets` (`GET /api/catalog/facets`)
```json
{
  "ranges": [
    { "slug": "corps", "name": "Gamme Corps", "count": 3 },
    { "slug": "cheveux", "name": "Gamme Cheveux", "count": 3 },
    { "slug": "pure", "name": "Gamme Pure", "count": 3 }
  ],
  "needs": [
    { "slug": "hydratation", "name": "Hydratation", "count": 4 },
    { "slug": "nutrition", "name": "Nutrition", "count": 5 },
    { "slug": "reparation", "name": "Réparation", "count": 3 },
    { "slug": "apaisement", "name": "Apaisement", "count": 2 }
  ],
  "price": { "min": 1290, "max": 1890 }
}
```

### `Cart`
```json
{
  "items": [
    {
      "productId": "cm...",
      "slug": "chantilly-de-mangue",
      "name": "Chantilly de Mangue",
      "imageUrl": "/uploads/products/mangue.png",
      "volumeMl": 200,
      "unitPriceCents": 1890,
      "quantity": 1,
      "lineTotalCents": 1890,
      "stock": 100
    }
  ],
  "itemCount": 3,
  "subtotalCents": 5170,
  "discountCents": 0,
  "promo": null,
  "shippingEstimateCents": 490,
  "freeShippingRemainingCents": 730,
  "freeShippingThresholdCents": 5900,
  "totalCents": 5660
}
```
Note : si `promo` appliqué : `"promo": { "code": "BIENVENUE10", "type": "PERCENT", "value": 10 }`.

### `Quote` (`POST /api/checkout/quote`)
```json
{
  "subtotalCents": 5170,
  "discountCents": 0,
  "promo": null,
  "shippingCents": 490,
  "codFeeCents": 0,
  "totalCents": 5660,
  "freeShippingThresholdCents": 5900,
  "isFreeShipping": false
}
```

### `OrderSummary`
```json
{
  "id": "cm...",
  "number": "SB2026-00458",
  "status": "DELIVERED",
  "paymentMethod": "CARD",
  "paymentStatus": "PAID",
  "subtotalCents": 5170,
  "discountCents": 0,
  "shippingCents": 490,
  "codFeeCents": 0,
  "totalCents": 5660,
  "createdAt": "2026-01-12T16:45:00.000Z",
  "items": [
    {
      "productId": "cm...",
      "productName": "Chantilly de Mangue",
      "volumeMl": 200,
      "imageUrl": "/uploads/products/mangue.png",
      "unitPriceCents": 1890,
      "quantity": 1
    }
  ]
}
```

### `OrderDetail` (étend `OrderSummary`)
```json
{
  "email": "marie.kouadio@email.com",
  "phone": "06 00 00 00 00",
  "shippingMethodCode": "HOME",
  "shippingMethodName": "Livraison à domicile (2 à 5 jours ouvrés)",
  "shippingAddress": {
    "firstName": "Marie",
    "lastName": "Kouadio",
    "line1": "15 Rue des Palmiers",
    "line2": null,
    "postalCode": "75012",
    "city": "Paris",
    "country": "FR",
    "phone": "06 00 00 00 00"
  },
  "relayPoint": null,
  "promoCode": null,
  "trackingNumber": "COLI9104827FR",
  "paidAt": "2026-01-12T16:46:00.000Z",
  "shippedAt": "2026-01-13T10:00:00.000Z",
  "deliveredAt": "2026-01-15T12:15:00.000Z",
  "statusHistory": [
    { "status": "CONFIRMED", "note": "Paiement validé par carte bancaire", "createdAt": "..." }
  ]
}
```

### `PublicSettings` (`GET /api/settings/public`)
```json
{
  "paymentMode": "mock",
  "stripePublishableKey": null,
  "paypalEnabled": false,
  "googleEnabled": false,
  "facebookEnabled": false,
  "freeShippingThresholdCents": 5900,
  "codFeeCents": 190,
  "contactEmail": "contact@saniyabeauty.com",
  "contactPhone": "06 00 00 00 00",
  "contactHours": "Du lundi au vendredi, de 9h à 18h",
  "contactAddress": "Saniya Beauty\nAbidjan, Côte d'Ivoire",
  "bannerLeftText": "Livraison offerte dès 59 € d'achat en France",
  "bannerRightText": "Produits naturels | Beurres de Côte d'Ivoire",
  "socialLinks": {
    "instagram": "...",
    "tiktok": "...",
    "facebook": "...",
    "youtube": "..."
  }
}
```

---

## 3. Liste complète des endpoints

### Santé & Paramètres
- `GET /api/health` (Public) → `{ status: "ok", db: "up" }`
- `GET /api/settings/public` (Public) → `PublicSettings`

### Authentification
- `POST /api/auth/register` (Public) · Body `{ email, password, firstName, lastName, phone?, newsletterOptIn? }` → `201 { user }`
- `POST /api/auth/login` (Public) · Body `{ email, password, remember? }` → `200 { user }`
- `POST /api/auth/logout` (Public) → `200 { ok: true }`
- `POST /api/auth/refresh` (Public via cookie) → `200 { user }`
- `GET /api/auth/me` (Client) → `200 { user }`
- `POST /api/auth/forgot-password` (Public) · Body `{ email }` → `200 { ok: true, message }`
- `POST /api/auth/reset-password` (Public) · Body `{ token, password }` → `200 { ok: true }`
- `GET /api/auth/google` · `GET /api/auth/google/callback` (Public si configuré)
- `GET /api/auth/facebook` · `GET /api/auth/facebook/callback` (Public si configuré)

### Catalogue, Avis & Recherche
- `GET /api/ranges` (Public) → `Range[]` (avec produits préchargés pour l'accueil si `?includeProducts=true`)
- `GET /api/needs` (Public) → `Need[]`
- `GET /api/catalog/facets` (Public) → `Facets`
- `GET /api/products` (Public) · Query `range, needs (csv), minPrice, maxPrice, sort (popularity|price_asc|price_desc|newest|rating), q, bestSeller, page, limit` → `{ items: ProductCard[], total, page, limit }`
- `GET /api/products/:slug` (Public) → `ProductDetail`
- `GET /api/products/:slug/related` (Public) → `ProductCard[]`
- `GET /api/products/:slug/reviews` (Public) · Query `page, limit` → `{ items: Review[], total, page, limit }`
- `POST /api/products/:slug/reviews` (Client) · Body `{ rating (1-5), comment }` → `201 Review`
- `GET /api/reviews/featured` (Public) → `[{ id, authorName, rating, comment, productName, productSlug }]`
- `GET /api/search?q=` (Public) → `{ products: ProductCard[], articles: ArticleSummary[] }`

### Panier & Favoris
- `GET /api/cart` (Public/Cookie) → `Cart`
- `POST /api/cart/items` (Public/Cookie) · Body `{ productId, quantity }` → `Cart`
- `PATCH /api/cart/items/:productId` (Public/Cookie) · Body `{ quantity }` → `Cart`
- `DELETE /api/cart/items/:productId` (Public/Cookie) → `Cart`
- `DELETE /api/cart` (Public/Cookie) → `Cart`
- `POST /api/cart/promo` (Public/Cookie) · Body `{ code }` → `Cart`
- `DELETE /api/cart/promo` (Public/Cookie) → `Cart`
- `GET /api/favorites` (Client) → `ProductCard[]`
- `POST /api/favorites/:productId` (Client) → `{ ok: true }`
- `DELETE /api/favorites/:productId` (Client) → `{ ok: true }`
- `POST /api/favorites/merge` (Client) · Body `{ productIds: string[] }` → `ProductCard[]`

### Livraison, Checkout, Commandes & Paiements
- `GET /api/shipping-methods` (Public) → `ShippingMethod[]`
- `GET /api/relay-points?postalCode=` (Public) → `[{ id, name, address, postalCode, city, hours }]`
- `POST /api/checkout/quote` (Public/Cookie) · Body `{ shippingMethodCode, paymentMethod, country }` → `Quote`
- `POST /api/orders` (Public/Cookie) · Body `{ email, phone, shippingAddress, shippingMethodCode, relayPoint?, paymentMethod, saveAddress? }` → `{ orderNumber, guestAccessToken, payment: { type: 'mock'|'stripe'|'paypal'|'cod', clientSecret?, paypalOrderId? }, order: OrderDetail }`
- `GET /api/orders/:number?token=` (Public avec `guestAccessToken` ou Client propriétaire) → `OrderDetail`
- `GET /api/orders/:number/invoice?token=` (Public avec `guestAccessToken` ou Client propriétaire) → PDF (`application/pdf`)
- `POST /api/orders/track` (Public) · Body `{ orderNumber, email }` → `OrderDetail`
- `POST /api/payments/mock/confirm` (Public, mode mock uniquement) · Body `{ orderNumber, guestAccessToken, cardNumber, exp, cvc, holderName }` → `{ status: 'PAID'|'FAILED', orderNumber, message? }`
- `POST /api/payments/stripe/webhook` (Public Stripe signature, rawBody) → `{ received: true }`
- `POST /api/payments/paypal/capture` (Public) · Body `{ orderNumber, paypalOrderId }` → `{ status: 'PAID', orderNumber }`

### Espace Client (`/api/me`, Client)
- `GET /api/me` → `User`
- `PATCH /api/me` · Body `{ firstName?, lastName?, phone?, newsletterOptIn? }` → `User`
- `PATCH /api/me/password` · Body `{ currentPassword, newPassword }` → `{ ok: true }`
- `GET /api/me/export` → Export JSON complet RGPD
- `DELETE /api/me` · Body `{ password? }` → `{ ok: true }` (anonymise le compte)
- `GET /api/me/addresses` → `Address[]`
- `POST /api/me/addresses` → `201 Address`
- `PATCH /api/me/addresses/:id` → `Address`
- `DELETE /api/me/addresses/:id` → `{ ok: true }`
- `PATCH /api/me/addresses/:id/default` → `Address`
- `GET /api/me/orders` → `OrderSummary[]`
- `GET /api/me/orders/:number` → `OrderDetail`
- `POST /api/me/orders/:number/cancel` → `OrderDetail` (si statut `CONFIRMED` ou `PENDING_PAYMENT`)
- `GET /api/me/orders/:number/invoice` → PDF (`application/pdf`)

### Contenu, Contact & Newsletter
- `GET /api/article-categories` (Public) → `[{ id, slug, name }]`
- `GET /api/articles?category=&page=&limit=` (Public) → `{ items: ArticleSummary[], total, page, limit }`
- `GET /api/articles/:slug` (Public) → `ArticleDetail`
- `GET /api/faq?contact=` (Public) → `FaqItem[]`
- `GET /api/pages/:slug` (Public) → `{ slug, title, content, updatedAt }`
- `POST /api/contact` (Public) · Body `{ name, email, subject, message }` → `201 { ok: true }`
- `POST /api/newsletter/subscribe` (Public) · Body `{ email }` → `201 { ok: true }`
- `GET /api/newsletter/unsubscribe?token=` (Public) → `{ ok: true }`

### Administration (`/api/admin`, Rôle `ADMIN` requis → `403` sinon)
- `GET /api/admin/stats` → `{ revenueCents, ordersCount, averageOrderCents, customersCount, pendingMessagesCount, lowStockProducts, topProducts, recentOrders }`
- `GET /api/admin/products` · `POST /api/admin/products` · `PATCH /api/admin/products/:id` · `DELETE /api/admin/products/:id`
- `POST /api/admin/products/:id/images` (multipart `file`) · `DELETE /api/admin/products/:id/images/:imageId`
- `GET /api/admin/orders?status=&q=&page=` · `GET /api/admin/orders/:number` · `PATCH /api/admin/orders/:number/status` (`{ status, trackingNumber?, note? }`) · `POST /api/admin/orders/:number/refund`
- `GET /api/admin/reviews?approved=` · `PATCH /api/admin/reviews/:id` (`{ isApproved?, isFeatured? }`) · `DELETE /api/admin/reviews/:id`
- `GET /api/admin/messages` · `PATCH /api/admin/messages/:id` (`{ status }`)
- `GET /api/admin/newsletter` · `GET /api/admin/newsletter/export` (`text/csv`)
- `GET /api/admin/articles` · `POST /api/admin/articles` · `PATCH /api/admin/articles/:id` · `DELETE /api/admin/articles/:id`
- `GET /api/admin/faq` · `POST /api/admin/faq` · `PATCH /api/admin/faq/:id` · `DELETE /api/admin/faq/:id`
- `GET /api/admin/promos` · `POST /api/admin/promos` · `PATCH /api/admin/promos/:id` · `DELETE /api/admin/promos/:id`
- `GET /api/admin/pages` · `PUT /api/admin/pages/:slug`
- `GET /api/admin/settings` · `PATCH /api/admin/settings`
