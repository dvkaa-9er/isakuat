#!/bin/sh
set -e

# UPLOADS_DIR and DATABASE_URL both point into the mounted persistent
# volume (/data - see fly.toml [mounts]), so uploaded chapter pages and
# the SQLite file both survive restarts and redeploys.
UPLOADS_DIR="${UPLOADS_DIR:-/data/uploads}"
DB_PATH="/data/isakuat.db"

mkdir -p "$UPLOADS_DIR"

# public/uploads ships empty in the image (see Dockerfile) - replace it
# with a symlink into the volume so saveUploadedImage() (which always
# writes under public/uploads) actually persists across deploys.
if [ ! -L /app/public/uploads ]; then
  rm -rf /app/public/uploads
  ln -s "$UPLOADS_DIR" /app/public/uploads
fi

# Litestream (continuous backup of $DB_PATH to Tigris, see litestream.yml)
# is entirely optional: both steps below are no-ops until BUCKET_NAME is
# set, so a deploy with no Litestream secrets behaves exactly as before.
if [ -n "$BUCKET_NAME" ] && [ ! -f "$DB_PATH" ]; then
  npx litestream restore -config litestream.yml -if-replica-exists "$DB_PATH"
fi

npx prisma migrate deploy

if [ -n "$BUCKET_NAME" ]; then
  exec npx litestream replicate -config litestream.yml -exec "node_modules/.bin/next start -p ${PORT:-3000}"
else
  exec node_modules/.bin/next start -p "${PORT:-3000}"
fi
