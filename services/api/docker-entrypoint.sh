#!/bin/sh
# Runs database migrations (Postgres only), then serves the API.
set -e
case "$DATABASE_URL" in
  postgres*) echo "[entrypoint] alembic upgrade head"; alembic upgrade head ;;
  *) echo "[entrypoint] non-Postgres DATABASE_URL: tables are created on startup" ;;
esac
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-7860}" --proxy-headers --forwarded-allow-ips="*" --timeout-keep-alive 30
