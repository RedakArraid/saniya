#!/bin/sh
set -e

echo "Applying Prisma migrations..."
npx prisma migrate deploy

if [ "$SEED_ON_START" = "true" ] && [ -f "dist/prisma/seed.js" ]; then
  echo "Running idempotent database seed..."
  node dist/prisma/seed.js
fi

echo "Starting Saniya Beauty backend..."
exec node dist/src/main.js
