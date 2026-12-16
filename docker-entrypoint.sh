#!/bin/sh
set -e

# UPLOADS_DIR points into the mounted persistent volume (/data - see
# fly.toml [mounts]), so uploaded chapter pages survive restarts and
# redeploys. The database itself is Postgres (Fly Managed Postgres),
# which has its own backups - nothing DB-related needs the volume.
UPLOADS_DIR="${UPLOADS_DIR:-/data/uploads}"

mkdir -p "$UPLOADS_DIR"

npx prisma migrate deploy

exec node_modules/.bin/next start -p "${PORT:-3000}"
