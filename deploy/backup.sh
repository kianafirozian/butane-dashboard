#!/usr/bin/env bash
# پشتیبان از دیتابیس با بررسی سلامت؛ ۳۰ نسخه آخر نگه داشته می‌شود
set -euo pipefail
cd "$(dirname "$0")/.."
DEST="${BACKUP_DIR:-$HOME/butane-backups}"
mkdir -p "$DEST"
OUT="$DEST/data-$(date +%F-%H%M%S).db"
node --env-file-if-exists=.env packages/db/scripts/backup.mjs "$OUT"
ls -1t "$DEST"/data-*.db 2>/dev/null | tail -n +31 | xargs -r rm --
