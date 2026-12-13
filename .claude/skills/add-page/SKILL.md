---
name: add-page
description: Use when adding a new logged-in screen under apps/web/app/(app)/, including its server actions and Nav tab. Not for the login page or API routes.
---

# Add a page

The `(app)` layout (`apps/web/app/(app)/layout.tsx`) already renders the header, `Nav` and `<main>`. A page renders only its own content.

## Steps

1. Read a close existing page first: `cheques/` (list plus actions), `users/` (owner-only), `factor/[id]/page.tsx` (detail page with `params`).
2. Create `apps/web/app/(app)/<name>/page.tsx` as an async server component. Guard it first:
   - `await requireUser()` from `@/lib/auth` for any logged-in user.
   - `await requireOwner()` for owner-only screens. Never rely on hiding the Nav tab.
3. Query with `db` and the table objects from `@butane/db` inside the page. Use `computeBalances()` from `@/lib/balance` when debts are needed.
4. Put mutations in `apps/web/app/(app)/<name>/actions.ts`, starting with `'use server'`. Each exported action:
   - calls `requireUser()` or `requireOwner()` as its first statement;
   - parses `FormData` with small helpers (`n()` and `s()` in `cheques/actions.ts`);
   - on bad input, returns with `redirect('/<name>?error=<code>')`;
   - after a write, calls `revalidatePath('/<name>')`, plus `revalidatePath('/dashboard')` when balances or totals change, then `redirect`.
5. Add the item in `apps/web/components/Nav.tsx`: the four most used screens are in `primary`, the rest in `moreItems()`. Owner-only items go after the `if (isOwner)` line. Keep the Persian label short.
   Active state uses `p.startsWith(href)`, so a new href must not be a prefix of another one.
6. Build markup from the existing classes in `apps/web/app/globals.css`:
   - `.toolbar` for filters and actions, `.card` for each block, `table` with `th` and `td` for lists;
   - `.btn`, `.btn.primary`, `.btn.sm`, `.btn.danger`;
   - `.badge.ok|warn|bad|mut` for status; `.field` + `.input` + `.cols` for forms;
   - `.err` for errors, `.hint` for real warnings, `details.acc` for optional forms.
7. Show `searchParams.error` the way `users/page.tsx` does (`searchParams: { error?: string }`).
8. No inline `style={{...}}` for layout. If the same style appears twice, add a class to `globals.css`. Follow the `ui-house-style` skill.
9. Run the `verify-change` skill before reporting the page as done.

## Query style

The driver is `better-sqlite3`, so every query is synchronous. There is no `Promise.all` to write and no `prisma` object. Prisma habits to drop: `include`, `orderBy: { id: 'asc' }`, `data:`, nested `create`.

```ts
import { and, db, desc, eq, clients, sales } from '@butane/db'

const active = db.select().from(clients).where(eq(clients.active, true)).all()
const latest = db.select().from(sales).orderBy(desc(sales.id)).limit(20).all()
const one = db.select().from(clients).where(eq(clients.id, id)).get()
const withTank = db.query.clients.findMany({ with: { tankModel: true } })
const owed = db.select().from(sales).where(and(eq(sales.clientId, id), eq(sales.status, 'SETTLED'))).all()
```

- `eq`, `and`, `or`, `gte`, `lt`, `desc`, `sql` and the other operators come from `@butane/db`.
- `db.query.<table>.findMany({ with: { ... } })` loads relations. It works only for relations declared in `packages/db/src/schema.ts`.
- `where` on a `db.query` call is `{ id }`, not `eq(...)`.
- Writes:
  ```ts
  const [row] = db.insert(clients).values({ name, phone }).returning()
  db.update(clients).set({ active: false }).where(eq(clients.id, id)).run()
  ```
- Several rows that must succeed or fail together go in one synchronous transaction. No `await` inside it:
  ```ts
  db.transaction((tx) => {
    const [sale] = tx.insert(sales).values(data).returning()
    tx.insert(saleItems).values(items.map((it) => ({ ...it, saleId: sale.id }))).run().run()
  })
  ```

## Snippet

```ts
// apps/web/app/(app)/<name>/actions.ts
'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth'

export async function saveSomething(formData: FormData) {
  await requireUser()
  const name = String(formData.get('name') || '').trim()
  // Bad input: go back with an error code, do not throw.
  if (!name) redirect('/<name>?error=name')
  revalidatePath('/<name>')
  redirect('/<name>')
}
```

## Checklist

- [ ] The guard is the first statement in the page and in every action.
- [ ] Owner-only data is guarded in code, not only hidden in Nav.
- [ ] Nav tab added with a short Persian label; the active state works.
- [ ] No `prisma` import or Prisma call shape remains in the new files.
- [ ] Every write calls `revalidatePath` and then redirects.
- [ ] No new hex colors and no inline layout styles.
- [ ] `npm run typecheck` passes.
