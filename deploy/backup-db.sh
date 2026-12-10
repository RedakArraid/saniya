#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/opt/saniya/backups"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
RETENTION_DAYS=14

mkdir -p "${BACKUP_DIR}"

backup_env() {
  local env_name="$1"
  local env_dir="/opt/saniya/${env_name}"
  local project_name="saniya-${env_name}"

  if [ ! -f "${env_dir}/.env" ]; then
    return 0
  fi

  # Lire POSTGRES_USER et POSTGRES_DB depuis .env sans polluer l'environnement courant
  local pg_user pg_db out_file
  pg_user="$(grep -E '^POSTGRES_USER=' "${env_dir}/.env" | head -n1 | cut -d= -f2- | tr -d '"'\''\r')"
  pg_db="$(grep -E '^POSTGRES_DB=' "${env_dir}/.env" | head -n1 | cut -d= -f2- | tr -d '"'\''\r')"
  pg_user="${pg_user:-saniya}"
  pg_db="${pg_db:-saniya_${env_name}}"
  out_file="${BACKUP_DIR}/${project_name}-${TIMESTAMP}.sql.gz"

  if docker compose --project-directory "${env_dir}" -p "${project_name}" exec -T db pg_isready -U "${pg_user}" -d "${pg_db}" >/dev/null 2>&1; then
    docker compose --project-directory "${env_dir}" -p "${project_name}" exec -T db \
      pg_dump -U "${pg_user}" -d "${pg_db}" --clean --if-exists | gzip -9 > "${out_file}"
    chmod 600 "${out_file}"
    echo "[OK] ${out_file}"
  else
    echo "[SKIP] Base ${project_name} indisponible" >&2
  fi
}

backup_env "prod"
backup_env "staging"

find "${BACKUP_DIR}" -type f -name '*.sql.gz' -mtime +"${RETENTION_DAYS}" -delete
