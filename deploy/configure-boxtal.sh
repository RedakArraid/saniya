#!/usr/bin/env bash
set -euo pipefail

ENV_NAME="${1:-}"
if [ "${ENV_NAME}" != "prod" ] && [ "${ENV_NAME}" != "staging" ]; then
  echo "Usage: saniya-boxtal <prod|staging>" >&2
  exit 1
fi

ENV_DIR="/opt/saniya/${ENV_NAME}"
ENV_FILE="${ENV_DIR}/.env"
if [ ! -f "${ENV_FILE}" ]; then
  echo "Erreur: ${ENV_FILE} introuvable." >&2
  exit 1
fi

BOXTAL_ENV_VAL="test"
if [ "${ENV_NAME}" = "prod" ]; then
  BOXTAL_ENV_VAL="prod"
fi

echo "=== Configuration Boxtal API v3 (${ENV_NAME} -> BOXTAL_ENV=${BOXTAL_ENV_VAL}) ==="
read -r -p "BOXTAL_ACCESS_KEY: " BXT_ACCESS
read -r -s -p "BOXTAL_SECRET_KEY: " BXT_SECRET
echo ""
read -r -s -p "BOXTAL_WEBHOOK_SECRET (Entrée pour laisser inchangé/vide): " BXT_WH
echo ""

echo "--- Coordonnées expéditeur (étiquettes & enlèvements) ---"
read -r -p "Société [Saniya Beauty]: " S_COMPANY
read -r -p "Prénom expéditeur: " S_FIRST
read -r -p "Nom expéditeur: " S_LAST
read -r -p "Rue complète (ex: 12 Rue de la Paix): " S_STREET
read -r -p "Code postal (ex: 75002): " S_ZIP
read -r -p "Ville (ex: Paris): " S_CITY
read -r -p "Téléphone (ex: +33782460261): " S_PHONE
read -r -p "E-mail [contact@saniyabeauty.com]: " S_EMAIL

BXT_ACCESS="$(printf '%s' "${BXT_ACCESS}" | xargs)"
BXT_SECRET="$(printf '%s' "${BXT_SECRET}" | xargs)"
BXT_WH="$(printf '%s' "${BXT_WH}" | xargs)"
S_COMPANY="$(printf '%s' "${S_COMPANY:-Saniya Beauty}" | xargs)"
S_EMAIL="$(printf '%s' "${S_EMAIL:-contact@saniyabeauty.com}" | xargs)"

if [ -z "${BXT_ACCESS}" ] || [ -z "${BXT_SECRET}" ]; then
  echo "Erreur: BOXTAL_ACCESS_KEY et BOXTAL_SECRET_KEY sont obligatoires." >&2
  exit 1
fi
if [ -z "${S_FIRST}" ] || [ -z "${S_LAST}" ] || [ -z "${S_STREET}" ] || [ -z "${S_ZIP}" ] || [ -z "${S_CITY}" ] || [ -z "${S_PHONE}" ]; then
  echo "Erreur: toutes les coordonnées expéditeur sont obligatoires." >&2
  exit 1
fi

python3 - "${ENV_FILE}" "${BOXTAL_ENV_VAL}" "${BXT_ACCESS}" "${BXT_SECRET}" "${BXT_WH}" "${S_COMPANY}" "${S_FIRST}" "${S_LAST}" "${S_STREET}" "${S_ZIP}" "${S_CITY}" "${S_PHONE}" "${S_EMAIL}" <<'PY'
import sys
from pathlib import Path

env_path = Path(sys.argv[1])
_, _, env_val, ak, sk, wh, comp, fn, ln, st, zp, ct, ph, em = sys.argv

updates = {
    "BOXTAL_ENV": env_val,
    "BOXTAL_ACCESS_KEY": ak,
    "BOXTAL_SECRET_KEY": sk,
    "BOXTAL_SENDER_COMPANY": comp,
    "BOXTAL_SENDER_FIRSTNAME": fn,
    "BOXTAL_SENDER_LASTNAME": ln,
    "BOXTAL_SENDER_STREET": st,
    "BOXTAL_SENDER_POSTAL_CODE": zp,
    "BOXTAL_SENDER_CITY": ct,
    "BOXTAL_SENDER_COUNTRY": "FR",
    "BOXTAL_SENDER_PHONE": ph,
    "BOXTAL_SENDER_EMAIL": em,
}
if wh:
    updates["BOXTAL_WEBHOOK_SECRET"] = wh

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

echo "Test d'authentification Boxtal API v3..."
for _ in $(seq 1 20); do
  if [ "$(docker inspect -f '{{.State.Health.Status}}' "saniya-${ENV_NAME}-backend-1" 2>/dev/null || true)" = "healthy" ]; then
    docker compose -p "saniya-${ENV_NAME}" ${COMPOSE_FILES} exec -T backend node -e '
const bUrl = (process.env.BOXTAL_ENV === "prod") ? "https://api.boxtal.com" : "https://api.boxtal.build";
const auth = Buffer.from(process.env.BOXTAL_ACCESS_KEY + ":" + process.env.BOXTAL_SECRET_KEY).toString("base64");
fetch(bUrl + "/iam/account-app/token", {
  method: "POST",
  headers: { Accept: "application/json", Authorization: "Basic " + auth }
}).then(async r => {
  const txt = await r.text();
  if (!r.ok) { console.error("Erreur Boxtal HTTP", r.status, txt); process.exit(1); }
  const data = JSON.parse(txt);
  console.log("Authentification Boxtal OK (expiresIn=" + data.expiresIn + "s)");
}).catch(e => { console.error(e); process.exit(1); });
'
    exit 0
  fi
  sleep 2
done

echo "Le backend redémarre encore ; vérifiez les logs: docker compose -p saniya-${ENV_NAME} logs -f backend" >&2
