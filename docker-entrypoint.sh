#!/bin/sh
set -e

# Sync the schema to the database when there is one, then start the API (which also serves
# web/dist). Swap `db:push` for `db:migrate` once you commit generated migrations.
# The database is optional: an app that stores no data runs without DATABASE_URL. An app that
# does depends on @scaffold/db in apps/api/package.json, and Devfab then requires DATABASE_URL
# before it ships, so it never reaches this point without one.
if [ -n "${DATABASE_URL:-}" ]; then
  echo "Applying database schema…"
  npm run db:push
else
  echo "No DATABASE_URL: starting without a database."
fi

# Signed session cookies need a key. Without SESSION_SECRET, generate one for this container and keep it
# where the API and the QA mint (a separate process in the same container) both read it.
SESSION_SECRET_FILE="${SESSION_SECRET_FILE:-/app/.session-secret}"
if [ -z "${SESSION_SECRET:-}" ] && [ ! -s "$SESSION_SECRET_FILE" ]; then
  (umask 077 && head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$SESSION_SECRET_FILE")
fi

echo "Starting API on :${PORT:-5000}"
cd /app/apps/api
exec node dist/index.cjs
