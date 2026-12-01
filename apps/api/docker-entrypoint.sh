#!/bin/sh
set -e

# DoD: migrate deploy + start (no-op migrate until prisma/schema.prisma is in the image)
if [ -f prisma/schema.prisma ]; then
  echo "Applying Prisma migrations..."
  npx prisma migrate deploy
else
  echo "No prisma/schema.prisma yet — skipping migrate deploy."
fi

exec node src/server.js
