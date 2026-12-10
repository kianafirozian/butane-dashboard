#!/usr/bin/env bash
# نصب اولیه روی سرور اوبونتو:  bash deploy/setup.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
command -v pm2 >/dev/null || sudo npm i -g pm2

if [ ! -f .env ]; then
  cp .env.example .env
  sed -i "s/^SESSION_SECRET=.*/SESSION_SECRET=$(openssl rand -hex 32)/" .env
  echo ">> فایل .env ساخته شد. OWNER_PHONE و OWNER_PASSWORD را در آن تنظیم کنید و دوباره اجرا کنید:"
  echo "   nano .env && bash deploy/setup.sh"
  exit 1
fi

bash deploy/update.sh
# First install needs the owner account; update.sh no longer seeds.
npm run seed
pm2 save
echo ">> برای روشن شدن بعد از ری‌استارت سرور، دستوری که این فرمان چاپ می‌کند را اجرا کنید:"
pm2 startup || true
