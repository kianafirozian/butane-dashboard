---
name: deploy
description: Use when deploying, updating, backing up, restoring or troubleshooting the Shoale app on the Ubuntu VPS with the deploy/ scripts, pm2 and Caddy. Never print .env values.
---

# Deploy and operate on the VPS

Stack: Ubuntu VPS, Node 22, pm2 process `butane` on port 3000, Caddy in front for HTTPS. Scripts live in `deploy/`: `setup.sh` (first install), `update.sh` (every update), `backup.sh`, and `Caddyfile.example`.

## Environment variables

Set in `.env` at the repo root (copied from `.env.example`). Names only, never values:

- `DATABASE_URL`: `file:./data.db`
- `SESSION_SECRET`: at least 32 characters. The app refuses to start in production without it (`lib/auth.ts`).
- `OWNER_PHONE`, `OWNER_PASSWORD`: owner login. `update.sh` refuses the default password.
- `FAMILY_PHONES`: comma-separated phone numbers for family users.

To check that a variable is set without printing it: `grep -q '^SESSION_SECRET=.' .env && echo set`.

## First install

1. `git clone` the repo, then `cd butane-dashboard`.
2. `bash deploy/setup.sh`. The first run creates `.env` with a random `SESSION_SECRET` and exits.
3. Edit `.env` to set `OWNER_PHONE` and `OWNER_PASSWORD`, then run `bash deploy/setup.sh` again. It runs `update.sh`, then `pm2 save` and `pm2 startup`. Run the command that `pm2 startup` prints, with sudo.

## Update

1. Push the change to `main` from your machine.
2. On the VPS: `cd ~/butane-dashboard && bash deploy/update.sh`.
3. `update.sh` runs `deploy/backup.sh` first, then `git pull --ff-only`, `npm ci`, `db:migrate`, `build`, and `pm2 restart butane --update-env`. `setup.sh` runs the seed once after it on first install.
4. Check the site and the logs (see Operate).

Schema changes reach the VPS only as committed SQL files in `packages/db/drizzle/`. `db:migrate` applies the ones not yet recorded in `data.db`. Never edit or delete a migration file that has already run on the VPS, and never change the schema by hand there.

Never edit files on the server by hand. The next `git pull` overwrites them.

## Backup and restore

- Backups: `bash deploy/backup.sh` writes `$HOME/butane-backups/data-<date>.db` (or `BACKUP_DIR`) through SQLite's backup API (`packages/db/scripts/backup.mjs`), runs `PRAGMA integrity_check` on the copy, and keeps the newest 30. The database runs in WAL mode, so never back it up with a plain `cp` while the app is running. The README suggests a daily cron: `0 3 * * * cd ~/butane-dashboard && bash deploy/backup.sh`.
- Restore (no script exists, so do it by hand):
  ```bash
  bash deploy/backup.sh                       # keep the current state first
  pm2 stop butane
  rm -f packages/db/prisma/data.db-wal packages/db/prisma/data.db-shm   # a stale WAL would be replayed onto the restored file
  cp "$HOME/butane-backups/data-<stamp>.db" packages/db/prisma/data.db
  npm run db:migrate     # only if migrations were applied after that backup
  pm2 start butane
  ```
- A restored file carries its own `__drizzle_migrations` table, so `db:migrate` applies only what the backup is missing.
- Do not copy `.env` or `data.db` into git. Both are gitignored.

## Operate

- Status: `pm2 status`. Logs: `pm2 logs butane --lines 100`.
- Restart after an env change: `pm2 restart butane --update-env`.
- Save the process list after changes: `pm2 save`.
- Local health check on the VPS: `curl -sI http://localhost:3000/login | head -1` should show `200`.

## Caddy

- Copy `deploy/Caddyfile.example` to `/etc/caddy/Caddyfile` and replace `yourdomain.com`. It proxies to `localhost:3000`.
- Validate before reload: `sudo caddy validate --config /etc/caddy/Caddyfile`.
- Apply: `sudo systemctl reload caddy`. Logs: `sudo journalctl -u caddy -n 100`.

## Checklist

- [ ] Backup written before any schema change or restore.
- [ ] `update.sh` finished without error and `pm2 status` shows `butane` online.
- [ ] `/login` returns 200 locally and through the domain.
- [ ] No secret values were printed, pasted or committed.
- [ ] For schema changes, the `db-change` skill steps were followed and the new files under `packages/db/drizzle/` are committed.
