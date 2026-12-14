#!/bin/sh
set -e

# UPLOADS_DIR and DATABASE_URL both point into the mounted persistent
# volume (/data - see fly.toml [mounts]), so uploaded chapter pages and
# the SQLite file both survive restarts and redeploys.
UPLOADS_DIR="${UPLOADS_DIR:-/data/uploads}"

mkdir -p "$UPLOADS_DIR"

# public/uploads ships empty in the image (see Dockerfile) - replace it
# with a symlink into the volume so saveUploadedImage() (which always
# writes under public/uploads) actually persists across deploys.
if [ ! -L /app/public/uploads ]; then
  rm -rf /app/public/uploads
  ln -s "$UPLOADS_DIR" /app/public/uploads
fi

npx prisma migrate deploy

exec node_modules/.bin/next start -p "${PORT:-3000}"
