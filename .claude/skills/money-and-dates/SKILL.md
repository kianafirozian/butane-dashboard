---
name: money-and-dates
description: Use when code handles rial amounts, totals or debts, Jalali dates, month ranges, Persian digits, or parses user input for either. Lists the actual helper names in packages/shared.
---

# Money and dates

## Money (rial, bigint)

- Amounts are stored in rial as `bigint` through the `rial` column type in `packages/db/src/schema.ts`: `sales.total`, `saleItems.lineTotal`, `cheques.amount`, `payments.amount`, `products.salePrice`. 1 toman = 10 rial.
- Drizzle returns these columns as JS `bigint`, so `row.total` is ready to use. Do not pass it through `Number`.
- Convert user input once, at the boundary: `BigInt(Math.round(amount))` as in `cheques/actions.ts`. `BigInt(1.5)` throws.
- Sum in bigint, never `Number`. Summing rows in JS is exact:
  ```ts
  // BigInt(0), not 0n: tsconfig targets ES2017, and 0n needs ES2020.
  const total = rows.reduce((acc, r) => acc + r.amount, BigInt(0))
  ```
- SQL aggregates skip the column type, so SQLite returns a JS `number` that may be rounded. Cast to text and parse with `BigInt`:
  ```ts
  import { db, sales, sql, and, gte, lt } from '@butane/db'
  const [row] = db
    .select({ total: sql<string>`cast(coalesce(sum(${sales.total}), 0) as text)` })
    .from(sales)
    .where(and(gte(sales.date, start), lt(sales.date, end)))
  const total = BigInt(row?.total ?? '0')
  ```
  Drizzle's own `sum()` helper is typed `string | null` but holds a number at runtime here, which is why the cast is written out.
- Call `Number()` only on the final value you display. It is exact below 2^53, far above any real total. Never on intermediate sums.
- Display with `<Amount rial={value} />` from `apps/web/components/Amount.tsx`. It accepts `number | bigint`, shows Persian digits in toman only (there is no rial in the UI). Pass the stored rial value. Do not divide by 10 yourself.
- Inputs are in toman. Use `<AmountInput />` (built on `useMoneyInput` in `apps/web/lib/useMoneyInput.ts`): it groups digits and spells the amount in words. Server actions convert once with `tomanToRial(n)`; show stored values in forms with `rialToToman(v)` (both in `@butane/shared/format`).
- Legacy: `lib/balance.ts` (`computeBalances`, returns `Map<number, number>`) and the totals in `income/page.tsx` use `Number(...)` sums. Do not copy that. Move them to bigint when you touch them.

## Formatting (`@butane/shared/format`)

- `faNum(n)`: number to Persian digits with separators.
- `faDigits(s)`: Latin digits in a string to Persian. `enDigits(s)`: the reverse, for parsing.
- `fmtJFa(d)`: Date to a Persian Jalali string, `۱۴۰۵/۰۹/۱۰`.
- `todayJalaliStr()`: today as an unpadded Latin string, `1405/9/10`, for form defaults.
- `parseJalali(s)`: returns `Date | null`. Accepts Persian or Latin digits and `/`, `-`, `.` separators.
- `daysUntil(d)`: whole days from today; negative means past.
- `gasStatusInfo(status)` and `gasStatusLabels`: label and CSS class for REQUESTED, DELIVERED, SETTLED.

## Jalali (`@butane/shared/jalali`)

- `toJalali(d)` returns `{ jy, jm, jd }`. `toGregorian(jy, jm, jd)` returns `{ gy, gm, gd }`.
- `jalaliToDate(jy, jm, jd)` returns a Date at 12:00 local time.
- `fmtJ(d)` returns `1405/09/10` with Latin, zero-padded digits.
- `monthRange(jy, jm)` returns `{ start, end }`. `end` is exclusive.
- `monthNames` lists the Persian month names. Index with `jm - 1`.

## Dates in the database

- `datetime` columns store integer milliseconds and come back as JS `Date`. Write `Date` values and compare them with `gte`, `lt` and the other operators from `@butane/db`.

## Month reports

- Read `y` and `m` from `searchParams`. Default to `toJalali(new Date())`, clamp the month to 1 to 12 (see `income/page.tsx`).
- Filter with `and(gte(sales.date, start), lt(sales.date, end))`. Use `lt`, not `lte`, or the first instant of the next month leaks in.
- For the last N months, step back and wrap the year (the loop in `dashboard/page.tsx`).
- Heading: `monthNames[jm - 1]` plus `faDigits(String(jy))`.

## Timezone

- `toJalali` and `monthRange` use the server's local timezone. Keep the VPS on the business timezone and check it with `timedatectl`.

## Checklist

- [ ] No `Number` arithmetic on money except the final displayed value.
- [ ] Literals are `BigInt(...)`, not `0n`.
- [ ] SQL sums are cast to text and parsed with `BigInt`.
- [ ] User dates are parsed with `parseJalali` and shown with `fmtJFa`.
- [ ] Ranges use `gte` and `lt`.
