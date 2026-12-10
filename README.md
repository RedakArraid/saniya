# Saniya Beauty — Boutique e-commerce

Boutique en ligne de soins naturels au beurre de karité de Côte d’Ivoire (Gammes Corps, Cheveux et Pure), dotée d’un espace client, d’un journal beauté, d’un tunnel de commande complet (domicile, point relais, carte bancaire, PayPal, paiement à la livraison) et d’un back-office d’administration.

## Stack technique

- **Frontend** : Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS, TanStack Query)
- **Backend** : NestJS 11 (REST API, validation DTO, authentification JWT en cookies HTTP-only, Prisma ORM)
- **Base de données** : PostgreSQL 16
- **Reverse proxy** : Nginx (point d’entrée unique frontend + `/api` + `/uploads`)
- **E-mails locaux** : Mailpit (serveur SMTP + interface web de prévisualisation)
- **Administration BDD (optionnelle)** : Adminer (`--profile tools`)
- **Tests E2E** : Playwright (`e2e/`)

---

## Démarrage rapide

1. Vérifier ou copier le fichier d’environnement :
   ```bash
   cp .env.example .env
   ```
   *(Le dépôt inclut déjà un `.env` prêt pour le développement local sur le port `8088`.)*

2. Démarrer l’ensemble de la stack :
   ```bash
   make up
   ```
   Au premier démarrage (`SEED_ON_START=true`), la base est automatiquement migrée et peuplée avec les gammes, produits, articles, FAQ et comptes de démonstration.

---

## URLs d’accès locales

| Service | URL (`.env` actuel) | URL (`.env.example`) | Notes |
| --- | --- | --- | --- |
| **Boutique & site vitrine** | http://localhost:8088 | http://localhost:8080 | Variable `APP_PORT` |
| **Back-office admin** | http://localhost:8088/admin | http://localhost:8080/admin | Compte admin requis |
| **API Backend (via Nginx)** | http://localhost:8088/api/health | http://localhost:8080/api/health | Healthcheck JSON |
| **Sitemap & Robots** | http://localhost:8088/sitemap.xml | http://localhost:8080/sitemap.xml | `/robots.txt` également disponible |
| **Mailpit (e-mails locaux)** | http://localhost:8025 | http://localhost:8025 | Variable `MAILPIT_UI_PORT` |
| **Adminer (PostgreSQL)** | http://localhost:8082 | http://localhost:8081 | Démarrer avec `docker compose --profile tools up -d` |

---

## Comptes de démonstration

| Rôle | E-mail | Mot de passe |
| --- | --- | --- |
| **Cliente démo** | `marie.kouadio@email.com` | `Saniya2026!` |
| **Administrateur** | `admin@saniyabeauty.com` | `AdminSaniya2026!` |

---

## Codes promo de test

Saisissables depuis `/panier` ou lors du récapitulatif de commande (`/commande`) :

- **`BIENVENUE10`** : 10 % de réduction sur votre commande (sans minimum d’achat)
- **`LIVRAISON`** : livraison offerte dès 30 € d’achat

---

## Paiement de test (`PAYMENT_MODE=mock`)

Par défaut, l’application tourne avec `PAYMENT_MODE=mock` (aucune clé Stripe requise). Lors du paiement par carte sur `/commande` :

- **Paiement accepté** : toute carte se terminant par **`4242`** (ex. `4242 4242 4242 4242`)
- **Paiement refusé** : carte se terminant par **`0002`** (ex. `4000 0000 0000 0002`)

Les modes **PayPal** (simulé) et **Paiement à la livraison** (+1,90 € de frais par défaut) sont également utilisables directement.

---

## Activer Stripe (mode test ou réel)

1. Dans `.env`, configurer `PAYMENT_MODE=stripe` et renseigner vos clés Stripe :
   ```env
   PAYMENT_MODE=stripe
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_PUBLISHABLE_KEY=pk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```
2. Lancer la stack avec le profil `stripe` afin de démarrer le conteneur `stripe-cli` qui relaie automatiquement les webhooks vers `http://backend:4000/api/payments/stripe/webhook` :
   ```bash
   docker compose --profile stripe up -d --build
   ```

---

## Commandes `Makefile`

| Commande | Description |
| --- | --- |
| `make up` | Construit et démarre tous les services en arrière-plan |
| `make dev` | Démarre la stack en mode développement avec rechargement à chaud |
| `make down` | Arrête et supprime les conteneurs (conserve les volumes) |
| `make reset` | Réinitialise complètement la base de données et les volumes (`down -v` puis `up`) |
| `make seed` | Ré-exécute le script de seed Prisma dans le conteneur backend |
| `make test` | Exécute la suite de tests unitaires/intégration du backend (`npm test`) |
| `make e2e` | Lance les tests end-to-end Playwright (`cd e2e && npx playwright test`) |
| `make logs` | Suit les logs de tous les services (`--tail=100`) |
| `make ps` | Affiche l’état des conteneurs Docker Compose |
| `make deploy-staging` | Synchronise et déploie la stack **staging** sur `vps-saniya` |
| `make deploy-prod` | Synchronise et déploie la stack **production** sur `vps-saniya` |
| `make deploy-all` | Déploie **staging** puis **production** sur `vps-saniya` |
| `make vps-status` | Affiche l’état de tous les conteneurs sur le VPS |

---

## Déploiement VPS (`staging` & `prod` avec Traefik HTTPS)

Le VPS (`vps-saniya`) héberge un reverse proxy **Traefik v3** avec certificats TLS automatiques **Let’s Encrypt** sur le réseau Docker `traefik-public`, et deux stacks isolées :

- **Production** (`/opt/saniya/prod`, projet `saniya-prod`) : `https://saniyabeauty.com` (`www.saniyabeauty.com`) et API `https://api.saniyabeauty.com`, `SEED_DEMO=false` (catalogue réel + compte admin, aucune commande/client fictif).
- **Staging** (`/opt/saniya/staging`, projet `saniya-staging`) : `https://staging.saniyabeauty.com` et API `https://api.staging.saniyabeauty.com`, `SEED_DEMO=true` (données de démonstration, `X-Robots-Tag: noindex, nofollow`, interface web **Mailpit** exposée en HTTPS derrière BasicAuth).

### Commandes de déploiement

```bash
# Déployer uniquement staging
make deploy-staging

# Déployer uniquement prod
make deploy-prod

# Consulter les logs ou l'état sur le VPS
make vps-status
make vps-logs-staging
make vps-logs-prod
```

Les fichiers de référence se trouvent dans [`docker-compose.vps.yml`](./docker-compose.vps.yml), [`docker-compose.staging.yml`](./docker-compose.staging.yml) et [`deploy/`](./deploy/). Des sauvegardes PostgreSQL quotidiennes compressées sont conservées 14 jours dans `/opt/saniya/backups/` via `/opt/saniya/backup-db.sh`.

### Activer Stripe sur le VPS (Prod & Staging)

- **Emplacement des clés sur `vps-saniya`** :
  - Production *(clés Live `pk_live_...`, `sk_live_...`, `whsec_...`)* : `/opt/saniya/prod/.env`
  - Staging *(clés Test `pk_test_...`, `sk_test_...`, `whsec_...`)* : `/opt/saniya/staging/.env`
- **Commande rapide interactive** après `ssh vps-saniya` (met à jour le `.env` et redémarre le backend en quelques secondes sans rebuild) :
  ```bash
  saniya-stripe prod
  saniya-stripe staging
  ```
- **Webhooks Stripe** (événements `payment_intent.succeeded` et `payment_intent.payment_failed`) :
  - Production : `https://api.saniyabeauty.com/api/payments/stripe/webhook`
  - Staging : `https://api.staging.saniyabeauty.com/api/payments/stripe/webhook`

### Activer Boxtal API v3 (Points Relais & Étiquettes)

- **Commande interactive** sur le VPS (`ssh vps-saniya`) :
  ```bash
  saniya-boxtal prod
  saniya-boxtal staging
  ```
- **Webhooks Boxtal** (`DOCUMENT_CREATED` et `TRACKING_CHANGED`) :
  - Production : `https://api.saniyabeauty.com/api/boxtal/webhook`
  - Staging : `https://api.staging.saniyabeauty.com/api/boxtal/webhook`
