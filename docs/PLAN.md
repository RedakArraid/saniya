# Plan complet & état d'avancement — Saniya Beauty

Ce document rassemble l'intégralité du plan technique, des choix d'architecture, de l'analyse des maquettes et de l'état d'avancement afin que tout développeur ou agent puisse reprendre le projet sans contexte préalable.

---

## 1. Contexte & Stack technique

| Couche | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router, TypeScript, `output: 'standalone'`), Tailwind CSS, TanStack Query, `react-hook-form` + `zod`, `embla-carousel-react`, `lucide-react`, `sonner`, `@stripe/react-stripe-js`, `next/font` |
| **Backend** | NestJS 11 (TypeScript), Prisma 6, `class-validator`, Passport (JWT, Google, Facebook), `argon2`, Nodemailer + Handlebars, `@nestjs/schedule`, `@nestjs/throttler`, `helmet`, `multer`, `pdfkit`, `stripe` |
| **Base de données** | PostgreSQL 16 (volume persistant `pgdata`) |
| **Infrastructure** | Docker Compose (`db`, `backend`, `frontend`, `nginx`, `mailpit`, + profils optionnels `tools` -> `adminer`, `stripe` -> `stripe-cli`) |
| **Tests** | Jest + `supertest` (backend), Playwright (E2E) |

### Ports réels configurés dans `.env` (machine locale)
> Les ports par défaut `8080` et `5433` étant occupés sur l'hôte par d'autres projets, `.env` utilise les ports suivants (alors que `.env.example` garde `8080`/`5433` par défaut) :

- **Site & API via Nginx** : `http://localhost:8088` (`APP_PORT=8088`, `APP_URL=http://localhost:8088`)
- **Mailpit UI** : `http://localhost:8025` (API mails : `http://localhost:8025/api/v1/messages`)
- **PostgreSQL (mode dev uniquement)** : `localhost:5434` (`DB_PORT=5434`)
- **Adminer (profil `tools`)** : `http://localhost:8082` (`ADMINER_PORT=8082`)

### Comptes de démonstration & Paiement
- **Cliente démo** : `marie.kouadio@email.com` / `Saniya2026!`
- **Administrateur** : `admin@saniyabeauty.com` / `AdminSaniya2026!` (défini dans `.env` via `ADMIN_EMAIL` / `ADMIN_PASSWORD`)
- **Mode de paiement** : `PAYMENT_MODE=mock` par défaut (prêt pour `PAYMENT_MODE=stripe` dès que `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` sont renseignées).
- **Cartes de test (mode `mock`)** :
  - Acceptée : carte se terminant par `4242` (ex. `4242 4242 4242 4242`)
  - Refusée : carte se terminant par `0002` (ex. `4000 0000 0000 0002`)

---

## 2. Analyse des maquettes (`docs/maquette/*.png`)

| # | Fichier | Écran | Fonctions clés |
|---|---|---|---|
| 1 | `01-accueil.png` | Accueil | Bandeau livraison offerte, header + recherche/compte/favoris/panier, hero carrousel 4 slides, 4 réassurances, Nos 3 Gammes, carrousel Best-Sellers, bloc Karité + 4 Engagements, 3 témoignages ★, newsletter, footer |
| 2 | `02-boutique.png` | Boutique | Bannière, fil d'Ariane, filtres (Gamme 3/3/3, Besoin avec compteurs 4/5/3/2, slider Prix 12,90–18,90 €), tri, produits groupés par gamme, encart « Le Karité de Côte d'Ivoire » |
| 3 | `03-compte-connexion.png` | Connexion | Connexion e-mail/mot de passe (œil, se souvenir de moi, mot de passe oublié), OAuth conditionnel Google/Facebook, CTA Créer mon compte |
| 4 | `04-confirmation.png` | Confirmation commande | N° `SB2026-00458`, détail articles, sous-total / livraison / total payé, adresse + mode livraison, paiement validé, « Et après ? » (4 étapes), « Suivre ma commande », « Vous aimerez aussi » |
| 5 | `05-contact.png` | Contact | Formulaire (nom, e-mail, sujet select, message), coordonnées, réseaux sociaux, FAQ accordéon (3), « Voir toutes les FAQ » |
| 6 | `06-checkout.png` | Checkout | Stepper 3 étapes, adresse complète, livraison (domicile 4,90 € / point relais 3,90 €), récap commande, paiement (CB / PayPal / à la livraison +1,90 €), bouton « Payer XX,XX € » |
| 7 | `07-article-karite.png` | Article conseil | Catégorie, hero, « Pourquoi… », 5 bienfaits, 3 étapes d'utilisation, 4 types de peau, astuce beauté, résumé, CTA boutique |
| 8 | `08-produit-mangue.png` | Fiche produit | Galerie 5 images + miniatures, badge gamme, note ★ (24 avis), prix, contenance 200 ml, quantité, ajout panier / favoris, 4 atouts, 5 onglets, ingrédients clés, produits liés |
| 9 | `09-panier.png` | Panier | Tableau (prix, quantité ±, total, supprimer), vider le panier, récap, barre de progression livraison offerte 59 €, « Passer à la commande », suggestions |
| 10 | `10-espace-client.png` | Espace client | Sidebar (tableau de bord, commandes, favoris, informations, adresses, mot de passe, déconnexion), dernières commandes + statut, infos, adresse par défaut, favoris, avantages |
| 11 | `11-a-propos.png` | À propos | Histoire (arbre à karité), 4 valeurs, engagement (mains tenant des noix), bannière verte |

### Catalogue (9 produits, 200 ml)
- **Gamme Corps** (*Soin corporel nourrissant*) :
  1. `Chantilly Karité Vanille Sugar` — 15,90 € — Soin corporel — Hydratation ★
  2. `Chantilly Karité Coco Fraise` — 15,90 € — Soin corporel — Hydratation
  3. `Chantilly Karité Florale` — 15,90 € — Soin corporel — Nutrition, Apaisement
- **Gamme Cheveux** (*Soins capillaires enrichis à l'huile de ricin*) :
  4. `Chantilly de Mangue` — 18,90 € — Hydrate en profondeur · Cheveux secs et cassants — Hydratation, Réparation ★
  5. `Chantilly de Cacao` — 16,90 € — Nourrit et assouplit · Cheveux rêches et ternes — Nutrition ★
  6. `Chantilly de Karité Exotique` — 16,90 € — Nourrit, répare et protège · Cheveux abîmés et fragilisés — Nutrition, Réparation
- **Gamme Pure** (*Beurres 100 % naturels — peau et cheveux*) :
  7. `Chantilly de Karité Pur` — 12,90 € — Soin nourrissant — Nutrition, Réparation ★
  8. `Chantilly de Mangue Pur` — 16,90 € — Hydrate en profondeur — Hydratation
  9. `Chantilly de Cacao Pur` — 12,90 € — Soin nourrissant et apaisant — Nutrition, Apaisement

> Compteurs attendus sur `/api/catalog/facets` : Gammes `3 / 3 / 3` ; Besoins : `Hydratation: 4`, `Nutrition: 5`, `Réparation: 3`, `Apaisement: 2` ; Prix : `1290 – 1890`.

### Règles métier & Charte visuelle
- **Livraison** : Domicile `4,90 €` (2–5 j ouvrés), Point relais `3,90 €` (2–4 j ouvrés), **offerte dès `59,00 €`** en France (`FR`).
- **Paiement à la livraison** : `+1,90 €`.
- **Numéro de commande** : `SB{AAAA}-{00000}` (la première créée après le seed est `SB2026-00459`).
- **Charte** : Chocolat profond `#493024` (`dark #3A251B`), Brun cacao `#795039`, Caramel `#BC916A`, Vert olive `#626D48` (`dark #4F593A`), Vert sauge `#B4BFA5`, Vert doux `#E4E9DD`, Crème `#FAF7F0`, Beige sable `#E9DDCE`, Blanc cassé `#FFFDF9`, Bordures `#DFD2C3` ; couleurs d'identification par référence (`#F6DEC2` Vanille Sugar, `#F4BFC5` Coco Fraise, `#E4C9EE` Florale, `#F8D17D` Mangue, `#A66336` Cacao, `#DCE19D` Karité Exotique, `#754022` Gamme Pure). Polices : `Libre Baskerville` (logo), `Cormorant Garamond` (titres), `Manrope` (descriptions Regular, boutons Medium `rounded-lg`, prix/nav SemiBold). Zéro dégradé artificiel, étoiles Caramel.

---

## 3. Architecture & choix structurants

- **Services Compose** : `db` (`postgres:16-alpine`), `backend` (NestJS sur `:4000`), `frontend` (Next.js sur `:3000`), `nginx` (point d'entrée `:8088`, `/` -> frontend, `/api/` & `/uploads/` -> backend), `mailpit` (`:8025` / SMTP `:1025`).
- **Même origine via Nginx** : cookies httpOnly (`sb_access`, `sb_refresh`, `cart_token`) sans problème de CORS.
- **Montants en centimes** (`Int`) et tous les calculs (remises, livraison, totaux) effectués exclusivement côté serveur.
- **Panier serveur** : lié à l'utilisateur ou au cookie `cart_token`, fusionné automatiquement à la connexion. Favoris invités en `localStorage`, fusionnés à la connexion.
- **Configuration runtime** : `GET /api/settings/public` expose `paymentMode`, `stripePublishableKey`, flags OAuth/PayPal et réglages boutique ; `export const dynamic = 'force-dynamic'` dans `frontend/src/app/layout.tsx` pour ne pas dépendre du backend au `docker build`.

---

## 4. Modèle de données (`backend/prisma/schema.prisma`)

- **Comptes** : `User` (`CUSTOMER|ADMIN`, `isAnonymized`), `RefreshToken`, `PasswordResetToken`, `Address`.
- **Catalogue** : `Range`, `Need`, `Product` (stock, best-seller, `highlights`, `benefits`, `ratingAvg`, `ratingCount`), `ProductImage`, `ProductNeed`, `Ingredient`, `ProductIngredient`, `Review` (`isApproved`, `isFeatured`), `Favorite`.
- **Panier & Ventes** : `PromoCode` (`PERCENT|FIXED|FREE_SHIPPING`), `Cart`, `CartItem`, `ShippingMethod`, `Order`, `OrderItem`, `OrderStatusHistory`, `OrderCounter`.
- **Contenus** : `ArticleCategory`, `Article` (blocs JSON), `FaqItem`, `Page` (Markdown), `ContactMessage`, `NewsletterSubscriber`, `StoreSettings`.
- **Statuts commande** : `PENDING_PAYMENT` → `CONFIRMED` → `PREPARING` → `SHIPPED` (« En cours de livraison ») → `DELIVERED` (« Livrée »), ou `CANCELLED`. Stock réservé à la création, restitué à l'annulation (cron 5 min annule les `PENDING_PAYMENT` > 30 min).

---

## 5. API

Spécification détaillée dans [api-contract.md](file:///Users/kader/Desktop/projet/saniya/docs/api-contract.md).

---

## 6. Routes Frontend

- Vitrine & Catalogue : `/`, `/boutique`, `/boutique/corps`, `/boutique/cheveux`, `/boutique/pure`, `/produit/[slug]`, `/recherche`, `/favoris`
- Contenus & Légal : `/conseils`, `/conseils/[categorie]`, `/conseils/[categorie]/[slug]`, `/a-propos`, `/contact`, `/faq`, `/livraison-retours`, `/cgv`, `/confidentialite`, `/mentions-legales`
- Tunnel d'achat : `/panier`, `/commande`, `/commande/confirmation/[numero]`, `/suivi-commande`
- Authentification & Espace client : `/compte/connexion`, `/compte/inscription`, `/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe`, `/compte`, `/compte/commandes`, `/compte/commandes/[numero]`, `/compte/favoris`, `/compte/informations`, `/compte/adresses`, `/compte/mot-de-passe`
- Back-office Admin : `/admin` (stats, produits, commandes, avis, messages, newsletter, articles, FAQ, pages, codes promo, réglages)

---

## 7. Ajouts au-delà de la maquette

1. **Codes promo** (`BIENVENUE10` -10 %, `LIVRAISON` livraison offerte ≥ 30 €) dans panier, checkout et admin CRUD.
2. **Bandeau cookies RGPD** (localStorage) + page confidentialité.
3. **RGPD compte** : `GET /api/me/export` (JSON) et `DELETE /api/me` (anonymisation) dans `/compte/informations`.
4. **Facture PDF** (`pdfkit`) : `GET /api/me/orders/:number/invoice` et `GET /api/orders/:number/invoice?token=`.
5. **Gestion stock** : badge « Rupture de stock » si `stock === 0`, « Plus que X en stock » si `≤ 5`, quantité bornée au stock.
6. **Avis clients** : pagination + formulaire d'avis connecté dans l'onglet Avis.
7. **Annulation client** : possible tant que `CONFIRMED` / `PENDING_PAYMENT` (remboursement Stripe ou simulé `REFUNDED` en mock).
8. **Pages `not-found.tsx`, `error.tsx`, `loading.tsx`** + **Back-office Admin** complet dès la v1.

---

## 8. État d'avancement (Checklist)

- [x] **Phase 0** : Socle Docker (`db`, `backend`, `frontend`, `nginx`, `mailpit`), Makefile, `.env` (`9610df7`)
- [x] **Phase 1** : Schéma Prisma, migration `0001_init`, seed complet idempotent, 20 visuels produits/éditoriaux (`3bcba71`)
- [x] **Contrat d'API** : `docs/api-contract.md` (`59d93c9`)
- [x] **Phase 2** : API catalogue, avis, recherche, contenus (`5123e32`)
- [x] **Phase 3** : API auth, comptes, adresses, favoris, RGPD (`5123e32`)
- [x] **Phase 4** : API panier, promo, commandes, paiements mock/Stripe, cron, factures PDF, e-mails, tests — 9/9 unit + 4/4 e2e, vérifs curl OK (`5123e32`)
- [x] **Phase 5** : Design system Tailwind & composants partagés
- [x] **Phase 6** : Pages vitrine, boutique, fiche produit, conseils, contact, à propos
- [x] **Phase 7** : Tunnel d'achat (panier, checkout mock/Stripe, confirmation, suivi)
- [x] **Phase 8** : Espace client complet
- [x] **Phase 9** : Back-office admin (API + UI)
- [x] **Phase 10** : Tests E2E Playwright **9/9 PASS**, tests backend **9/9 unit + 4/4 e2e PASS**, SEO/a11y (`60b5d9b`), contrôle visuel 1024 px via Playwright + finitions (`cc55e0d`), refonte Direction Artistique (`Libre Baskerville` / `Cormorant Garamond` / `Manrope`, nouvelle palette `#493024` / `#626D48` / `#FAF7F0` / `#E9DDCE` / `#FFFDF9`, e-mails/PDF harmonisés, 9/9 E2E PASS), `README.md` final (`0849cdf`), 7 images recadrées conservées (`HTTP 503` sur génération).

---

## 9. Reste à faire après retour des sous-agents

1. Commiter séparément `backend/` (`feat(api): ...`) et `frontend/` (`feat(ui): ...`), et commiter `maquette_saniya.zip` sans l'altérer.
2. Lancer `make reset` et vérifier toutes les assertions API (facets 3/3/3 et 4/5/3/2, totaux 5170 -> 5660, livraison offerte ≥ 5900, COD +190, `BIENVENUE10`, `SB2026-00459`, paiement 4242/0002 + Mailpit, 3 commandes Marie, 403 admin).
3. Passe d'intégration complète UI + backend (parcours achat mock, espace client Marie, admin).
4. **Phase 10** :
   - Suite Playwright dans `e2e/` (`baseURL: http://localhost:8088`) : les 8 scénarios principaux (achat mock 4242 + Mailpit, carte refusée 0002, COD +1,90 €, filtres boutique, inscription + favoris + fusion panier, mot de passe oublié via Mailpit, contact + newsletter, admin prix & statut commande) + code promo `BIENVENUE10`.
   - Contrôle visuel à 1024 px via sous-agent browser face à `docs/maquette/*.png`.
   - SEO (`metadata`, `sitemap.ts`, `robots.ts`, JSON-LD Product) et accessibilité.
   - Régénération des 7 visuels recadrés : tentée en Flash (`5a2e80fa-29b4-4b79-91f4-b515170f86e5`), mais échouée sur capacité serveur (`HTTP 503`). On conserve les 7 recadrages existants.
   - Mettre à jour `README.md` final (port `8088`, comptes démo, cartes test, activation Stripe, Makefile).

---

## 10. Vérification finale & Pièges connus

### Critères de validation finale
1. `make reset` puis `docker compose ps` → `db`, `backend`, `frontend`, `nginx`, `mailpit` tous `healthy`/`Up`.
2. `curl -s http://localhost:8088/api/health` → `{"status":"ok","db":"up"}` ; `curl -s http://localhost:8088/api/catalog/facets` conforme.
3. Tests backend Jest/supertest verts ; `cd e2e && npx playwright test` vert.
4. Parcours manuels : Marie (`marie.kouadio@email.com` / `Saniya2026!`) voit ses 3 commandes et 3 favoris ; Admin accède à `/admin`.

### Pièges connus
- **Build Next sans backend** : `export const dynamic = 'force-dynamic'` dans `src/app/layout.tsx` ; SSR via `INTERNAL_API_URL=http://backend:4000`, navigateur via `/api` relatif.
- **Webhook Stripe** : `NestFactory.create(AppModule, { rawBody: true })` obligatoire pour vérifier la signature.
- **Prisma sous Alpine** : `binaryTargets = ["native", "linux-musl-openssl-3.0.x"]` et `openssl` installé dans `backend/Dockerfile`.
- **Hot reload macOS** : `WATCHPACK_POLLING=true` et `CHOKIDAR_USEPOLLING=true` dans `docker-compose.dev.yml`.
- **Seed idempotent** : upserts + copie non destructrice dans `uploads/`.
- **Sous-agents sans commit** : pour éviter les conflits `.git/index.lock` entre sous-agents parallèles, seul l'agent coordinateur commite.

---

## 11. Répartition des modèles

> Règle : **ne jamais utiliser `inherit`** pour les nouveaux sous-agents ; passer explicitement `Model: "pro"` ou `Model: "flash"`. L'agent principal doit être sélectionné sur **Gemini Pro (réflexion élevée)** dans Settings → Model Selection.

| Tâche | Type | Modèle |
|---|---|---|
| Intégration backend ↔ frontend, vérifications API, débogage Docker, corrections transverses | `self` | **pro** |
| Suite Playwright e2e (écriture et exécution ; remonte tout bug applicatif au coordinateur) | `self` | **flash** |
| Contrôle visuel page par page vs maquettes | `browser` | **flash** |
| Corrections visuelles ciblées dans `frontend/` à partir du rapport visuel | `self` | **flash** |
| SEO (`metadata`, `sitemap.ts`, `robots.ts`, JSON-LD), accessibilité, `README.md` final | `self` | **flash** |
| Régénération des 7 visuels recadrés | `image-generator` | **flash** |

