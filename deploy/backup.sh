#!/usr/bin/env bash
# پشتیبان از دیتابیس؛ ۳۰ نسخه آخر نگه داشته می‌شود
set -euo pipefail
cd "$(dirname "$0")/.."
DB=packages/db/prisma/data.db
DEST="${BACKUP_DIR:-$HOME/butane-backups}"
[ -f "$DB" ] || { echo "دیتابیسی برای پشتیبان‌گیری نیست"; exit 0; }
mkdir -p "$DEST"
OUT="$DEST/data-$(date +%F-%H%M%S).db"
if command -v sqlite3 >/dev/null; then sqlite3 "$DB" ".backup '$OUT'"; else cp "$DB" "$OUT"; fi
ls -1t "$DEST"/data-*.db | tail -n +31 | xargs -r rm --
echo ">> پشتیبان: $OUT"
