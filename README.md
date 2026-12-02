# Saniya Beauty — Boutique e-commerce

Application e-commerce complète (Frontend Next.js 15, Backend NestJS 11 + Prisma, PostgreSQL 16, Mailpit, Nginx) entièrement orchestrée via Docker Compose.

## Démarrage rapide

1. Copier `.env.example` en `.env` si ce n'est pas déjà fait :
   ```bash
   cp .env.example .env
   ```
2. Lancer toute la stack :
   ```bash
   make up
   ```
3. Accéder aux services :
   - **Site vitrine & boutique** : `http://localhost:${APP_PORT}` (voir `.env`, par défaut `8080` ou `8088`)
   - **Back-office admin** : `http://localhost:${APP_PORT}/admin`
   - **Mailpit (e-mails locaux)** : `http://localhost:${MAILPIT_UI_PORT}` (défaut `8025`)

## Comptes de démonstration

- **Cliente démo** : `marie.kouadio@email.com` / `Saniya2026!`
- **Administrateur** : `admin@saniyabeauty.com` / `AdminSaniya2026!` (configuré dans `.env`)

## Cartes de test (mode `PAYMENT_MODE=mock`)

- **Paiement accepté** : toute carte se terminant par `4242` (ex. `4242 4242 4242 4242`)
- **Paiement refusé** : carte se terminant par `0002` (ex. `4000 0000 0000 0002`)

## Activer Stripe (mode réel / test)

1. Renseigner `PAYMENT_MODE=stripe`, `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY` et `STRIPE_WEBHOOK_SECRET` dans `.env`.
2. Lancer avec le profil `stripe` pour relayer les webhooks :
   ```bash
   docker compose --profile stripe up -d --build
   ```

## Commandes utiles

- `make dev` : lancement avec rechargement à chaud
- `make reset` : réinitialisation complète de la base de données et des volumes
- `make logs` : suivi des logs
- `make test` : tests backend
- `make e2e` : tests Playwright bout en bout
