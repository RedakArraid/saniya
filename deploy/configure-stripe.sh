#!/usr/bin/env bash
set -euo pipefail

ENV_NAME="${1:-}"
if [ "${ENV_NAME}" != "prod" ] && [ "${ENV_NAME}" != "staging" ]; then
  echo "Usage: saniya-stripe <prod|staging>" >&2
  exit 1
fi

ENV_DIR="/opt/saniya/${ENV_NAME}"
ENV_FILE="${ENV_DIR}/.env"
if [ ! -f "${ENV_FILE}" ]; then
  echo "Erreur: ${ENV_FILE} introuvable." >&2
  exit 1
fi

echo "=== Configuration Stripe (${ENV_NAME}) ==="
if [ "${ENV_NAME}" = "prod" ]; then
  echo "Environnement PRODUCTION : utilisez vos clés LIVE (pk_live_..., sk_live_..., whsec_...)."
else
  echo "Environnement STAGING : utilisez uniquement vos clés TEST (pk_test_..., sk_test_..., whsec_...)."
fi
echo ""

read -r -p "STRIPE_PUBLISHABLE_KEY (pk_...): " STRIPE_PK
read -r -s -p "STRIPE_SECRET_KEY (sk_...): " STRIPE_SK
echo ""
read -r -s -p "STRIPE_WEBHOOK_SECRET (whsec_..., Entrée pour laisser inchangé/vide): " STRIPE_WH
echo ""

STRIPE_PK="$(printf '%s' "${STRIPE_PK}" | xargs)"
STRIPE_SK="$(printf '%s' "${STRIPE_SK}" | xargs)"
STRIPE_WH="$(printf '%s' "${STRIPE_WH}" | xargs)"

if [ -z "${STRIPE_PK}" ] || [ -z "${STRIPE_SK}" ]; then
  echo "Erreur: STRIPE_PUBLISHABLE_KEY et STRIPE_SECRET_KEY sont obligatoires." >&2
  exit 1
fi

if [ "${ENV_NAME}" = "prod" ]; then
  case "${STRIPE_PK}" in pk_test_*)
    echo "Erreur: clé de test (pk_test_) interdite en production !" >&2; exit 1 ;;
  esac
  case "${STRIPE_SK}" in sk_test_*|rk_test_*)
    echo "Erreur: clé secrète de test interdite en production !" >&2; exit 1 ;;
  esac
else
  case "${STRIPE_PK}" in pk_live_*)
    echo "Erreur: clé live (pk_live_) interdite en staging !" >&2; exit 1 ;;
  esac
  case "${STRIPE_SK}" in sk_live_*|rk_live_*)
    echo "Erreur: clé secrète live interdite en staging !" >&2; exit 1 ;;
  esac
fi

python3 - "${ENV_FILE}" "${STRIPE_PK}" "${STRIPE_SK}" "${STRIPE_WH}" <<'PY'
import sys
from pathlib import Path

env_path = Path(sys.argv[1])
pk, sk, wh = sys.argv[2], sys.argv[3], sys.argv[4]

updates = {
    "PAYMENT_MODE": "stripe",
    "STRIPE_PUBLISHABLE_KEY": pk,
    "STRIPE_SECRET_KEY": sk,
}
if wh:
    updates["STRIPE_WEBHOOK_SECRET"] = wh

lines = env_path.read_text(encoding="utf-8").splitlines()
seen = set()
out = []
for line in lines:
    if not line or line.lstrip().startswith("#") or "=" not in line:
        out.append(line)
        continue
    k = line.split("=", 1)[0].strip()
    if k in updates:
        out.append(f"{k}={updates[k]}")
        seen.add(k)
    else:
        out.append(line)

for k, v in updates.items():
    if k not in seen:
        out.append(f"{k}={v}")

env_path.write_text("\n".join(out) + "\n", encoding="utf-8")
PY
chmod 600 "${ENV_FILE}"

COMPOSE_FILES="-f docker-compose.yml -f docker-compose.vps.yml"
if [ "${ENV_NAME}" = "staging" ]; then
  COMPOSE_FILES="${COMPOSE_FILES} -f docker-compose.staging.yml"
fi

echo "Redémarrage du backend (${ENV_NAME})..."
cd "${ENV_DIR}"
docker compose -p "saniya-${ENV_NAME}" ${COMPOSE_FILES} up -d --force-recreate backend
docker compose -p "saniya-${ENV_NAME}" ${COMPOSE_FILES} restart nginx

echo "Attente du healthcheck backend..."
for _ in $(seq 1 20); do
  if docker compose -p "saniya-${ENV_NAME}" ${COMPOSE_FILES} exec -T backend \
    node -e "fetch('http://127.0.0.1:4000/api/settings/public').then(async r=>{const d=await r.json(); console.log(JSON.stringify({paymentMode:d.paymentMode, hasKey:Boolean(d.stripePublishableKey)})); process.exit(r.ok?0:1)}).catch(()=>process.exit(1))" 2>/dev/null; then
    echo "Stripe configuré avec succès pour ${ENV_NAME}."
    exit 0
  fi
  sleep 2
done

echo "Le backend redémarre encore ; vérifiez avec: docker compose -p saniya-${ENV_NAME} logs -f backend" >&2
