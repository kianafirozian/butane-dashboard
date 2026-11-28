# butane-dashboard

داشبورد مدیریت مشتری‌ها، فروش گاز و تجهیزات، چک‌ها و پرداخت‌های ماهانه.

مونوریپو با **npm workspaces + Turborepo** (اجرای تسک‌ها با کش و ترتیب وابستگی‌ها از `turbo.json`):

- `apps/web` — اپ Next.js
- `packages/db` — Prisma + SQLite (`data.db`)، seed
- `packages/shared` — تاریخ شمسی و فرمت اعداد

## اجرا روی کامپیوتر خودتان

```bash
cp .env.example .env     # مقادیر را پر کنید
npm install
npm run db:push
npm run seed
npm run dev              # http://localhost:3000  (turbo run dev)
npm run typecheck        # تایپ‌چک همه پکیج‌ها، با کش
npm run build            # بیلد با کش
```

## هاست روی سرور (اوبونتو)

1. روی یک VPS اوبونتو لاگین کنید و پروژه را کلون کنید:
   ```bash
   git clone https://github.com/kianafirozian/butane-dashboard.git
   cd butane-dashboard
   bash deploy/setup.sh     # بار اول .env می‌سازد و می‌ایستد
   nano .env                # OWNER_PHONE و OWNER_PASSWORD (قوی!) را بگذارید
   bash deploy/setup.sh     # نصب، بیلد و اجرا با pm2 روی پورت 3000
   ```
2. برای دامنه و HTTPS، Caddy نصب کنید و `deploy/Caddyfile.example` را به‌عنوان `/etc/caddy/Caddyfile` بگذارید.
3. آپدیت‌های بعدی: `bash deploy/update.sh` (قبل از آپدیت خودکار پشتیبان می‌گیرد).
4. پشتیبان روزانه: `crontab -e` و اضافه کردن
   `0 3 * * * cd ~/butane-dashboard && bash deploy/backup.sh`

نکات امنیتی: `SESSION_SECRET` باید تصادفی و بلند باشد (در production بدون آن اپ اجرا نمی‌شود)، و `.env` و `data.db` هیچ‌وقت در git نیستند — پشتیبان آن‌ها را جدا نگه دارید.
