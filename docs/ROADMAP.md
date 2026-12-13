# Shoale (شعله) roadmap

## Current state

Shoale is a Persian RTL dashboard for a family butane/LPG and tank business. It is a Next.js 14 App Router app (`apps/web`) on Prisma and SQLite (`packages/db`), with Jalali dates and Persian digits from `packages/shared`. One OWNER and several family USERs sign in with phone and password. The app covers clients with tank model, region and balance; gas sales (REQUESTED, DELIVERED, SETTLED); printable equipment invoices (`/factor`); cheques (PENDING, CLEARED, BOUNCED); cash payments; inventory with stock moves and low-stock alerts; a monthly income page; a dashboard; user management; and a PWA shell. It runs on one Ubuntu VPS under pm2 and Caddy, with a nightly backup script in `deploy/`. There are no tests, no CI and no audit log. The only automated check is the comment-length rule (`scripts/check-comments.mjs`, run on staged files by `.githooks/pre-commit`).

Sizes: S is a day or two, M is up to a week, L is several weeks or needs a pilot.

## Now (next 2–4 weeks)

### 1. Fix balance calculation and cover it with tests (M)

Status (2026-12-07): done. `countedSales` is shared by the client list, client page, dashboard and income page, sums stay `bigint` until `Amount`, the income page splits cheques by status (bounced excluded), and `apps/web/lib/balance.test.ts` covers the cases in the acceptance criteria.

Why: when a client asks what they owe, the client list, the client page, the dashboard and the income page must give the same answer. Today they do not, and equipment invoices bought on credit are missing from most of them.

Findings:
- `apps/web/lib/balance.ts` filters sales with `NOT: { status: 'REQUESTED' }`. Prisma turns this into `NOT status = ?`, which is NULL for rows whose `status` is NULL. Every PRODUCT sale (equipment invoice) has a NULL status, so all invoices drop out of `computeBalances()`. The invoice's cash payment and cleared cheques are still subtracted, so a client who bought a tank on credit can show as settled or in credit. Confirmed on a copy of the local database. This affects `clients/page.tsx`, `dashboard/page.tsx` ("طلب از مشتری‌ها") and `income/page.tsx` ("طلب کل").
- `apps/web/app/(app)/clients/[id]/page.tsx` sums all sales, including REQUESTED gas, so the detail page and the list disagree for any client with an open request.
- `apps/web/app/(app)/income/page.tsx` counts REQUESTED gas in "فروش ماه", and "چک با سررسید این ماه" sums cheques of every status, including BOUNCED.
- Sums are converted to JS `Number` in `balance.ts`, the client page, the dashboard, the income page and `components/Amount.tsx`. Rial values stay below 2^53 (about 9 × 10^15) for this business, so this is consistency work, not an active bug.

Acceptance criteria:
- One shared function defines balance (sales that count, minus cash payments, minus cleared cheques) and is used by the client list, client page, dashboard and income page. The rule for REQUESTED gas is written down in that function's comment.
- Tests run against a temporary SQLite file and cover: invoice with NULL status, gas in each status, settle then un-settle, partial payment, pending/cleared/bounced cheques, a client in credit.
- Sums stay `bigint` until display. `Amount` accepts `bigint` without converting through `Number`.
- The income page labels cheques by status, and excludes or separates bounced ones.

### 2. Normalize numeric and date input on the server (S)

Why: family members type on Persian phone keyboards. A payment or stock entry that silently becomes 0 or a wrong number goes straight into a client's balance.

Findings:
- The `n()` helper in `clients/actions.ts`, `cheques/actions.ts` and `inventory/actions.ts`, and the parsing in `updateGasSaleAction` in `sales/actions.ts`, strip every non-ASCII digit. An amount typed as "۵۰۰۰۰۰" becomes 0 and is rejected, and a mixed entry such as "5۰۰0" becomes "50" and is accepted. The client forms (`GasForm.tsx`, `FactorForm.tsx`) call `enDigits` first; the server actions do not.
- `enDigits` in `packages/shared/src/format.ts` handles Persian digits (U+06F0–06F9) but not Arabic-Indic digits (U+0660–0669), which some Android keyboards produce.
- `createPaymentAction` falls back to today when the date does not parse, instead of rejecting it. `parseJalali` accepts day 30 of Esfand in non-leap years.
- `createFactor` and `createGasSale` trust JSON payloads; `Infinity` or very large `qty` reaches `BigInt(Math.round(...))` and throws a 500.

Acceptance criteria:
- One shared parser in `packages/shared` for rial amounts, quantities and Jalali dates, used by every server action. It accepts Persian, Arabic-Indic and ASCII digits and thousands separators, and rejects anything else.
- Invalid dates return an error message instead of defaulting to today.
- Unit tests for the parser, including mixed digits, separators, negative and non-finite values.

### 3. CI with typecheck, comment check and tests (S)

Why: the VPS is updated by `git pull` in `deploy/update.sh`, so a broken commit becomes a broken app for the family the same evening.

Acceptance criteria:
- A workflow runs on every push and pull request: `npm ci`, `npm run db:generate`, `npm run typecheck`, `npm run lint:comments` (all tracked files, not `--staged`), the tests from items 1 and 2, and `npm run build`.
- A deliberate type error, a 4-line comment and a failing test each fail the run.
- `.githooks/pre-commit` stays as the fast local check; CI is the gate.

### 4. Off-site backup and a restore drill (S)

Status (2026-12-13): local part done. `backup.sh` uses SQLite's backup API through `packages/db/scripts/backup.mjs` (no `sqlite3` CLI or `cp` fallback) and deletes any copy that fails `PRAGMA integrity_check`. Still open: encrypted off-site copies and the restore drill.

Why: all records live in one SQLite file on one VPS. `deploy/backup.sh` keeps 30 copies in `$HOME/butane-backups` on the same disk, so a lost or locked VPS loses the backups too. It also falls back to `cp` of the live file when `sqlite3` is missing, which can copy a half-written database.

Acceptance criteria:
- `backup.sh` fails loudly if `sqlite3` is missing, and runs `PRAGMA integrity_check` on each new copy.
- Each nightly copy is encrypted and sent off the server (a second host or storage the owner controls). At least two people know how to get the key.
- A written restore drill: restore last night's copy to a separate app instance, check integrity, compare a few client balances, pending cheques and stock counts. Record time taken and snapshot age. Repeat every three months.

### 5. Atomic, idempotent writes in server actions (M)

Status (2026-12-07): done. Settlement payments are linked by `Payment.kind = 'SETTLEMENT'` with a partial unique index per sale (existing rows migrated, duplicates and stale amounts repaired), `deleteSale` adds reversing `StockMove` rows instead of deleting history, `createFactor` checks the client and stock (an owner can allow negative stock), `deleteClientAction` counts and writes in one transaction, and `apps/web/lib/settlement.test.ts` (vitest, `npm test`) covers settle twice as two requests, un-settle, re-settle and a manual same-note payment. Open follow-up: an idempotency key for `createFactor` retries.

Why: two family members on two phones, or one double tap on a weak connection, can leave stock or a settlement payment out of step with reality.

Findings:
- `createStockMoveAction` (`inventory/actions.ts`) updates `Product.stock` and creates the `StockMove` as two separate writes.
- `updateGasSaleAction` and `updateSaleStatusAction` (`sales/actions.ts`) read the sale outside the transaction, and find the settlement payment by matching `note: 'تسویه گاز'`. Editing that payment's note or creating a manual payment with the same note breaks the link.
- `createFactor` (`factor/actions.ts`) lets stock go negative, decrements `max(1, round(qty))` so 0.5 units remove a whole unit, and does not check that the client exists and is active.
- `deleteSale` reverses stock using the product's current `isService` flag and deletes the original `StockMove` rows by note, so inventory history loses the sale and its reversal.
- `deleteClientAction` counts linked records, then deletes, outside a transaction.

Acceptance criteria:
- Every action that writes more than one row does so in one `prisma.$transaction`, with the reads it depends on inside it.
- The settlement payment is linked to its sale by a field (for example a `kind` column), not by note text. Existing rows are migrated.
- Invoice creation rejects insufficient stock for tracked products unless the owner allows negative stock.
- Deleting or voiding an invoice adds reversing `StockMove` rows instead of deleting the originals.
- A test submits the same settle action twice and sees one payment.

### 6. Audit log for money and stock (M)

Why: when a balance is disputed, the owner needs to see who changed what and when. Only `Sale.userId` records an actor today, with no foreign key; payments, cheques and stock moves have none. `setChequeStatus` overwrites status, and `deleteSale` removes the sale with its payments and cheques.

Acceptance criteria:
- An `AuditEvent` table (actor, time, entity, id, action, before/after JSON) written in the same transaction as sales, payments, cheque status changes, stock moves, client deactivation and user changes.
- An owner-only page filtered by client, entity and date.
- Events keep the actor's name after the user is deleted. Password hashes are never logged.

### 7. Auth and session hardening (S)

Why: the app is reachable from the internet and holds every client's debt and phone number.

Findings:
- `apps/web/lib/auth.ts` signs only the user id. Sessions last 30 days and cannot be revoked except by deactivating the user; `resetPasswordAction` does not log the user out elsewhere. The signature is compared with `!==` rather than a constant-time compare.
- `loginAction` has no rate limit, and passwords may be 4 characters (`users/actions.ts`).
- `setChequeStatus` in `cheques/actions.ts` redirects to a form field `back` that only has to start with `/`, so `//other-site` is an open redirect.
- `deploy/update.sh` runs `npm run seed` on every deploy. `packages/db/prisma/seed.mjs` reactivates every phone in `FAMILY_PHONES` and the owner, so a deactivated family member comes back after the next update. New family accounts get `OWNER_PASSWORD`.

Acceptance criteria:
- A `sessionVersion` on `User`, included in the cookie and bumped on password reset and deactivation.
- Login attempts limited per phone and per IP; minimum password length of 8.
- `back` accepted only from a fixed list of paths.
- Seed no longer changes `active` on existing users, and is not run on routine updates.

## Next (1–3 months)

### 8. Server timezone for Jalali dates (S)

Status (2026-12-13): done. `next.config.mjs` defaults `TZ` to `Asia/Tehran`, `deploy/update.sh` exports it for pm2, `.env.example` lists it, and the tests run in Tehran time.

Why: `toJalali`, `jalaliToDate`, `monthRange` (`packages/shared/src/jalali.ts`) and `daysUntil` (`format.ts`) use the process's local time. Nothing sets `TZ`, so on a UTC VPS a sale entered between 00:00 and 03:30 Tehran time is dated the previous day, and can land in the previous month on the income page.

Acceptance criteria:
- The app runs with `TZ=Asia/Tehran` (pm2 env and `.env.example`), or the helpers take Tehran time explicitly.
- Tests for month boundaries, Esfand in leap and non-leap years, and `daysUntil` around midnight.

### 9. Inventory corrections and product editing (S)

Why: the inventory page only creates products and adds stock. There is no action to edit a product's price, deactivate it, or record a loss or count correction (`createStockMoveAction` rejects `qty <= 0`). The family will either work around this with fake sales or stop trusting the stock numbers.

Acceptance criteria:
- Edit name, prices, low-stock threshold and active flag.
- Signed stock adjustments with a required reason, logged in the audit log.

### 10. Role permissions (S)

Why: today any USER can delete sales, change cheque status, adjust stock and see income (all use `requireUser()`); only user management uses `requireOwner()`.

Acceptance criteria:
- The owner decides which actions are owner-only (proposed: delete sale, change a cleared or bounced cheque, stock adjustments, income page).
- Checks enforced in server actions, not only hidden in the UI. Tests call each action as USER and OWNER.

### 11. Cheque follow-up and reminders (M)

Why: a bounced or forgotten cheque is the largest single loss for a small distributor. The dashboard already lists pending cheques due within 15 days; nothing reaches anyone who is not looking at it.

Acceptance criteria:
- Cheque status moves only PENDING to CLEARED or BOUNCED, plus an owner-only undo; today `setChequeStatus` allows any change.
- A cleared date is stored when a cheque is cleared (statements and audit need it).
- A daily job sends an SMS through an Iranian gateway such as Kavenegar to chosen family members for cheques due in N days and for overdue ones. It re-checks status before sending and does not send twice for the same cheque and day.

### 12. Client statement export (M)

Why: a printed statement settles disputes faster than scrolling. The client page shows at most 50 sales, 50 payments and 50 cheques, so older history is not visible at all.

Acceptance criteria:
- Statement for a date range: opening balance, each sale, payment and cheque, running balance, closing balance, using the balance function from item 1.
- Print view in RTL (browser print to PDF, like `factor/[id]/page.tsx`) and an Excel/CSV export with amounts as text or exact integers.
- Matches the client page balance for a client with more than 50 records.

### 13. Delivery planning by region (M)

Why: `/sales` already lists every REQUESTED gas sale, oldest first. It does not group by region or record when a delivery is planned, so trips are planned from memory.

Acceptance criteria:
- Open requests grouped by `Client.region`, with a group for clients without a region, showing address and phone.
- A planned delivery date on the sale, and a mobile list for one day's run.
- A `deliveredAt` timestamp set when status becomes DELIVERED (today only `Sale.date` exists).

### 14. Gas price history (S)

Why: the rate is typed by hand on every sale (`GasForm.tsx`). A default rate cuts typing errors, and history answers "what did we charge in Mehr".

Acceptance criteria:
- Owner sets a rate per kg with an effective date; the gas form pre-fills it and the rate can still be changed per sale.
- Existing sales keep their stored `gasRate`.

### 15. Pagination on long lists (S)

Why: lists are capped or unbounded. `clients/page.tsx` takes the first 100 clients by name and then applies the debt filter and counts to those 100, so the counts are wrong past 100 clients. `cheques/page.tsx` loads every cheque. The client page caps history at 50.

Acceptance criteria:
- Paging on clients, cheques and sales; the debt filter and counts computed over all clients.
- Query count per page does not grow with rows shown (the per-item `findUnique` in `createFactor` and `deleteSale` can be one `findMany`; low priority at current volume).

## Later

### 16. Refill reminders (M)

Why: knowing which regular clients are due for gas lets the family call before the client calls a competitor. Today `Client.tankCapacity` and `TankModel.capacity` are free text (for example "۵۰۰ گالن"), and there is no delivery timestamp. Depends on item 13.

Acceptance criteria:
- Capacity stored as a number with a unit, keeping the original text.
- For clients with at least three deliveries, an estimated next refill date from average interval and kg, shown as a list the family can dismiss. Compare estimates with actual requests before relying on it.

### 17. Offline delivery confirmation (L)

Why: only worth doing if weak coverage on delivery routes actually delays updates. `apps/web/public/sw.js` passes every request to the network and caches nothing.

Acceptance criteria:
- First measure how often this happens. If it matters, cache the day's delivery list and queue only "delivered" confirmations, with an operation id so a replay does not double-apply.
- Payments, cheques and stock stay online-only.

### 18. Schema migrations instead of `db push` (S)

Why: `deploy/update.sh` runs `prisma db push` against production. Items 5, 6, 11 and 13 add columns and change data, which should be reviewed and rehearsed on a restored backup.

Acceptance criteria:
- `prisma migrate` with committed migrations; `update.sh` runs `migrate deploy`.
- Each migration tested on a restored backup before deploy.

## Non-goals

- Customer-facing ordering, accounts or online payment.
- Full accounting, tax filing, payroll or bank reconciliation.
- Route optimization, GPS tracking or tank telemetry.
- Moving off SQLite or the single VPS for scale; the data volume does not need it.
- Multiple businesses or tenants in one install; native mobile apps.

## Risks and open questions for the owner

- When does gas become debt: at request, at delivery, or at settlement? Item 1 assumes at delivery. Can a client pay part of a delivery, and should "settled" then mean one full cash payment as it does now?
- How long ago did the first equipment invoice go in? Fixing item 1 will raise the shown debt of every client with an invoice on credit; the family should expect that and check a few clients by hand.
- Who should be allowed to delete sales, undo a cleared cheque, adjust stock and see income?
- Is anyone deactivated today who is still in `FAMILY_PHONES` in the VPS `.env`? They are reactivated on every update until item 7 lands.
- How much data loss is acceptable (one day? one hour?), and who besides the main operator can restore a backup?
- Who receives cheque SMS, how many days ahead, and who owns the gateway account and its cost?
- Are client regions consistent enough to group deliveries, or do they need cleanup first?
