# AGENTS.md

Guide for any coding agent (Claude Code, Codex, OpenCode, Cursor) working in this repo.

## What this is

Shoale (شعله): an internal dashboard for a family butane/LPG gas and tank business. It covers clients, gas sales, equipment invoices, cheques, cash payments, inventory and monthly income. The UI is Persian, RTL, with Jalali dates. One owner account plus a few family users. It runs on a single Ubuntu VPS.

## Layout

- `apps/web`: Next.js 16.5 App Router on React 19.3 (Turbopack by default), Tailwind v4, Node ≥ 20.9 (the VPS runs Node 22).
  - `app/(app)/<area>/page.tsx` is a logged-in screen; `actions.ts` next to it holds its server actions.
  - `lib/auth.ts` has `requireUser` and `requireOwner`; `lib/balance.ts` computes client balances.
  - `components/ui/` holds shadcn components (`button`, `dialog`, `alert-dialog`; config in `apps/web/components.json`). `app/base.css` holds design tokens and layout classes; `app/globals.css` loads Tailwind v4 (no preflight) on top and maps shadcn color names to those tokens.
- `packages/db`: Drizzle ORM + SQLite (`better-sqlite3` driver).
  - The schema is TypeScript in `src/schema.ts`; table objects and the client `db` are exported from `src/index.ts` as `@butane/db`.
  - Migration SQL files live in `drizzle/` (committed). The seed is `prisma/seed.mjs`, and the local DB file is `prisma/data.db` (gitignored).
- `packages/shared`: Jalali conversion (`src/jalali.ts`) and Persian number/date formatting (`src/format.ts`).
- `deploy/`: VPS setup, update and backup scripts (pm2 + Caddy).
- `docs/ROADMAP.md`: what to build next. `docs/decisions/`: architecture decision records.
- `.claude/skills/`: task playbooks (add-page, db-change, money-and-dates, ui-house-style, deploy, verify-change). Other agents should read them as plain Markdown.

## Commands

```bash
npm install            # also sets git hooks via "prepare"
npm run db:migrate      # apply committed migration SQL to the local SQLite file
npm run db:generate     # after editing schema.ts: write a new SQL file to packages/db/drizzle/
npm run db:studio       # browse tables in Drizzle Studio
npm run seed
npm run dev            # http://localhost:3000, via Turborepo
npm run typecheck
npm test               # Vitest: shared helpers, DB schema/migrations, balances (temp SQLite files)
npm run lint:comments  # comment-length rule, see below (there is no `next lint` in Next 16)
npm run build          # Turbopack
```

All env vars come from the root `.env` (see `.env.example`). Never print or commit their values.

## Rules

1. **No comment longer than 3 lines.** This covers `//` runs, `/* */` blocks, JSX comments and `#` runs in shell. The `.githooks/pre-commit` hook (`scripts/check-comments.mjs --staged`) enforces it. If a comment needs more, the code needs a better name or the text belongs in docs.
2. **Money is rial, stored as `BigInt`.** Never round-trip totals through floats. Display amounts with `<Amount rial={...} />`, which handles the toman/rial toggle. Details are in `.claude/skills/money-and-dates`.
3. **Dates are Jalali in the UI and `Date` in the DB.** Use the helpers in `packages/shared`; don't hand-roll conversions.
4. **Every page and every server action starts with `requireUser()` or `requireOwner()`.** The only public entry points are `/login` and its `loginAction`.
5. **UI must look hand-made, not generated.** That means no gradients, emoji, `+` prefixes in labels, em-dash sentences, filler captions or help paragraphs. Use the tokens and classes in `globals.css`. The full rules and checklist are in `.claude/skills/ui-house-style`.
6. **Persian copy is short and plain.** Buttons are verbs (`ثبت`, `ذخیره`) and empty states are one sentence.
7. **Schema changes:** back up `data.db` first, then follow `.claude/skills/db-change`. Edit `schema.ts`, run `db:generate`, read the generated SQL, then `db:migrate`. Never edit a migration that has already run.
8. Don't add dependencies without a reason you can state in one line. The VPS is in Iran, so prefer packages that need no external services at runtime.
9. **Queries go through `db` from `@butane/db`.** Queries are synchronous (`better-sqlite3`), and multi-row writes belong in one `db.transaction((tx) => { ... })` with no `await` inside. New columns reuse the `rial`, `datetime` and `bool` column types from `schema.ts`. Never give a `datetime` column a SQL default such as `CURRENT_TIMESTAMP`: it would store text instead of epoch milliseconds. Use `$defaultFn(() => new Date())` (the `now()` helper). Why Prisma was replaced is in `docs/decisions/0001-prisma-to-drizzle.md`.
10. **Pages read `params` and `searchParams` by awaiting them.** Request APIs are async too: `await cookies()` and `await headers()`. Never use a sync request API or an `UnsafeUnwrapped*` cast. The page template is in `.claude/skills/add-page`.

## Done means

- `npm run typecheck`, `npm test` and `npm run lint:comments` pass.
- Money, balance, date or parsing changes come with a Vitest test next to the code (`*.test.ts`). DB tests use a temp SQLite file, never `data.db`.
- You loaded the changed page in `npm run dev`, in both themes and at mobile width (≤720px).
- Nothing in `.env` or `*.db` is staged.

## Working with several agents

Several agents may share one checkout at the same time. Before starting:
- Claim files, not areas. Write down which files you will touch, and don't edit files another agent has claimed.
- Don't commit unless asked. Leave a short summary listing the files you changed and how you verified them.
- Docs, skills and scripts are good tasks to parallelize. UI changes to the same page are not.
