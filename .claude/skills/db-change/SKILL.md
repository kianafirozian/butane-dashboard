---
name: db-change
description: Use when changing packages/db/src/schema.ts (new table, column, relation or default) or the seed in packages/db/prisma/seed.mjs, before migrating the local database or production.
---

# Change the database schema

Drizzle ORM + SQLite. Schema: `packages/db/src/schema.ts`. Migrations: `packages/db/drizzle/*.sql` (committed). Local DB: `packages/db/prisma/data.db` (gitignored). `DATABASE_URL="file:./data.db"`.

## Steps

1. Back up before editing anything:
   ```bash
   bash deploy/backup.sh
   ```
   It writes a copy of `data.db` to `$HOME/butane-backups` (or `BACKUP_DIR`), through SQLite's backup API, and checks the copy with `PRAGMA integrity_check`. Confirm it printed `backup ok`.
2. Edit `schema.ts` with the file's conventions:
   - Money: the `rial` column type (BIGINT in SQLite, JS `bigint`). Never `integer()` or `real()` for money.
   - Dates: `datetime(...)`, or `now('name')` for a creation timestamp. Booleans: `bool(...)`. A plain `integer()` comes back as a JS `number`.
   - Status: `text('status', { enum: [...] })` with the allowed values, as `cheques.status` does.
   - A new required column on a table that already has rows needs `.default(...)` or must be nullable, or the migration fails on the VPS.
   - A new relation needs a `.references(...)` column, a `...Relations` block in the same file, and the matching entry on the other side. A new table needs a relations block too if pages will read it with `db.query.<table>`.
3. Generate the migration: `npm run db:generate`. It writes `packages/db/drizzle/NNNN_<name>.sql` and a snapshot under `drizzle/meta/`.
4. Read the SQL before applying it. SQLite cannot alter a column in place, so some changes rebuild the table. If the file contains `DROP TABLE`, `DELETE` or a column removal you did not intend, stop and ask the user.
5. Apply locally: `npm run db:migrate`. The file `__drizzle_migrations` inside `data.db` records which migrations ran.
6. Edit `packages/db/prisma/seed.mjs` only if the change needs reference rows. The seed must stay re-runnable. Check with `npm run seed` twice.
7. Find every query site before calling the change done:
   ```bash
   grep -rn "clients\." apps/web/app apps/web/components apps/web/lib
   grep -rn "<field>" apps/web/app apps/web/components apps/web/lib
   ```
   Replace `clients` with the table you changed. Check `select`, `insert`, `set`, `where`, `with`, `groupBy` and `db.transaction` blocks. If money moves, check `lib/balance.ts`.
8. Write `bigint` where the schema says `rial`: `BigInt(Math.round(amount))`. `BigInt(1.5)` throws.
9. Run `npm run typecheck`, then load the affected page with the `verify-change` skill.

## Fixing a migration

- Not applied anywhere yet: delete its `.sql` file and its `meta/NNNN_snapshot.json`, remove its entry from `meta/_journal.json`, fix `schema.ts`, run `db:generate` again.
- Already applied locally or on the VPS: leave it. Fix `schema.ts` and generate a new migration on top.
- Adding a value to a text `enum` is a type-only change. When `db:generate` reports no schema changes, there is nothing to migrate.

## Snippet

```ts
export const examples = sqliteTable('Example', {
  id: id(),
  // ریال: کل مبلغ
  amount: rial('amount').notNull().default(sql`0`),
  // OPEN | CLOSED
  status: text('status', { enum: ['OPEN', 'CLOSED'] }).notNull().default('OPEN'),
})
```

## Production

- Never run `db:migrate` on the VPS by hand.
- Commit `schema.ts` and the new files under `drizzle/`, push, then on the VPS run `bash deploy/update.sh`. It backs up first, then runs `git pull --ff-only`, `npm ci`, `db:migrate`, `build`, and restarts pm2. `setup.sh` seeds once on first install.
- A migration that rebuilds a table or changes data should first be run on a copy of a backup. For that and for restore steps, use the `deploy` skill.

## Checklist

- [ ] Backup exists and is not empty.
- [ ] Money fields use `rial`; no `Number` sums.
- [ ] New required fields have defaults.
- [ ] The generated SQL was read and has no unintended `DROP` or `DELETE`.
- [ ] Every query site was found by grep and updated.
- [ ] `npm run db:migrate` and `npm run typecheck` pass.
- [ ] `npm run seed` runs twice without error.
- [ ] No `datetime` column has a SQL default like `CURRENT_TIMESTAMP` (stores text, breaks reads). Use the `now()` helper.
