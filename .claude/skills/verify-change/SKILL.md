---
name: verify-change
description: Use before saying any change in this repo is done. Runs typecheck, Vitest, the comment-length check, then loads the changed page in the dev server and checks RTL, mobile and light theme.
---

# Verify a change

Do not report a change as done until these steps have run. Say what you ran and what it showed.

## Steps

1. Typecheck all packages: `npm run typecheck` (Turborepo runs `tsc --noEmit` in `apps/web`, `packages/db` and `packages/shared`). Zero errors. There is no client-generation step to run first; the types come from `packages/db/src/schema.ts`.
2. Comment check: `npm run lint:comments`. It runs `scripts/check-comments.mjs` and fails on any comment longer than 3 lines. This is the lint step: Next 16 removed `next lint`, so do not look for one. If the script is missing from the root `package.json`, say so in your report. Do not skip it silently.
3. For a new route, a server action or a schema change, also run `npm run build`. It uses Turbopack, the default bundler in Next 16, and catches invalid server action exports, async `params`/`searchParams` mistakes and build-time errors.
4. For a schema change, confirm the steps of the `db-change` skill first: a backup exists, the generated SQL under `packages/db/drizzle/` was read, and `npm run db:migrate` ran on the local database.
5. Start the app: `npm run dev`. It serves http://localhost:3000 (Turbopack). Keep the terminal output and watch it for errors.
6. Log in at http://localhost:3000/login with `OWNER_PHONE` and `OWNER_PASSWORD` from `.env`. Read them from the file; do not print or paste them. For owner-only pages, also log in as a family user and confirm the page redirects to `/dashboard`.
7. Load the changed page and check:
   - the browser console shows no uncaught errors, and the dev terminal shows no server error (`no such table` or `no such column` means a migration was not applied; a warning about a sync `params` or `searchParams` access means the page did not await them);
   - the layout is right-to-left, the Nav tab is highlighted (`.tab.on`), Persian text and Persian digits render;
   - dates are Jalali, and money changes when the تومان/ریال toggle in the header is switched;
   - each form submits, redirects, and shows the new value; the error path (bad input) shows `.err`.
8. Light theme: click the header chip labelled `تغییر تم`, reload, and check text, badges and inputs. Switch back to dark.
9. Mobile: set the viewport to 390px wide. Check there is no horizontal page scroll (`document.documentElement.scrollWidth <= window.innerWidth`), tables stay usable, and the tabs scroll inside `.tabs`.
10. Testing writes rows to the local `packages/db/prisma/data.db`. Run `bash deploy/backup.sh` before creating test data, and delete test rows afterwards.
11. Stop `npm run dev` when finished.

## Reporting

- List each command you ran and its result. Quote the first failing error if there is one.
- If you could not run a step (no browser, no login, script missing), say which step and why. Do not call it passed.

## Checklist

- [ ] `npm run typecheck` passes.
- [ ] `npm test` passes (Vitest). New money, balance, date or parsing logic has a `*.test.ts` next to it; DB tests use the temp-DB helper in `packages/db/src/test/setup.ts`, never `data.db`.
- [ ] `npm run lint:comments` passes, or its absence is reported.
- [ ] For routes, actions and schema changes, `npm run build` (Turbopack) passes.
- [ ] The changed page loads at http://localhost:3000 with no console or server errors.
- [ ] RTL, Persian labels and Jalali dates are correct.
- [ ] Light theme and 390px width both checked.
- [ ] Forms redirect and show updated values; error path checked.
- [ ] Test data cleaned up after a backup was taken.
