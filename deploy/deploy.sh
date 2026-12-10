#!/usr/bin/env bash
set -euo pipefail

TARGET="${1:-}"
VPS_HOST="${VPS_HOST:-vps-saniya}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

usage() {
  echo "Usage: $0 <staging|prod|all>" >&2
  exit 1
}

deploy_env() {
  local env_name="$1"
  local remote_dir="/opt/saniya/${env_name}"
  local project_name="saniya-${env_name}"
  local compose_files="-f docker-compose.yml -f docker-compose.vps.yml"

  if [ "${env_name}" = "staging" ]; then
    compose_files="${compose_files} -f docker-compose.staging.yml"
  elif [ "${env_name}" != "prod" ]; then
    usage
  fi

  echo "=== [${env_name}] Synchronisation vers ${VPS_HOST}:${remote_dir} ==="
  ssh -o BatchMode=yes "${VPS_HOST}" "mkdir -p '${remote_dir}'"
  rsync -az --delete \
    --exclude '.git' \
    --exclude 'node_modules' \
    --exclude '.next' \
    --exclude 'dist' \
    --exclude '.env' \
    --exclude 'e2e/node_modules' \
    --exclude 'e2e/test-results' \
    --exclude 'e2e/playwright-report' \
    --exclude 'maquette_saniya.zip' \
    "${ROOT_DIR}/" "${VPS_HOST}:${remote_dir}/"

  echo "=== [${env_name}] Vérification .env & build Docker Compose (${project_name}) ==="
  ssh -o BatchMode=yes "${VPS_HOST}" "bash -se" <<EOF
set -euo pipefail
cd "${remote_dir}"
if [ ! -f .env ]; then
  echo "ERREUR: ${remote_dir}/.env manquant sur ${VPS_HOST}." >&2
  exit 1
fi
docker compose -p "${project_name}" ${compose_files} up -d --build --remove-orphans
docker compose -p "${project_name}" ${compose_files} ps
EOF
}

case "${TARGET}" in
  staging)
    deploy_env "staging"
    ;;
  prod)
    deploy_env "prod"
    ;;
  all)
    deploy_env "staging"
    deploy_env "prod"
    ;;
  *)
    usage
    ;;
esac
