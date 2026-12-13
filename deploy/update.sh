#!/usr/bin/env bash
# آپدیت و (ری)استارت اپ:  bash deploy/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] || { echo "فایل .env وجود ندارد"; exit 1; }
set -a; . ./.env; set +a
# Jalali dates and "today" are computed in local time.
export TZ="${TZ:-Asia/Tehran}"

if [ "${#SESSION_SECRET}" -lt 32 ]; then echo "SESSION_SECRET باید حداقل ۳۲ کاراکتر باشد (openssl rand -hex 32)"; exit 1; fi
if [ -z "${OWNER_PASSWORD:-}" ] || [ "$OWNER_PASSWORD" = "12345678" ]; then echo "OWNER_PASSWORD را در .env روی یک رمز قوی بگذارید"; exit 1; fi

# پشتیبان قبل از هر آپدیت
bash deploy/backup.sh

[ -d .git ] && git pull --ff-only
npm ci
npm run db:migrate
npm run build

if pm2 describe butane >/dev/null 2>&1; then
  pm2 restart butane --update-env
else
  pm2 start "npm run start -w @butane/web" --name butane
fi
echo ">> اپ روی پورت 3000 اجرا شد"
