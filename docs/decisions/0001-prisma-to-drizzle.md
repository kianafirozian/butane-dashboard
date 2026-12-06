# 1. Move from Prisma to Drizzle ORM

- Status: accepted
- Date: 2026-12-06

## Context

Shoale is a family-run dashboard: one Next.js 14 app (`apps/web`) with server actions, one SQLite file on a single Ubuntu VPS, a handful of users. Money is rial, stored as 64-bit integers and handled as JS `bigint`. The people and agents who work on it write TypeScript and Persian copy, not SQL by choice.

The app was built on Prisma 5.22 with `prisma db push`. That caused repeated problems:

- Every `npm install` on a machine or VPS in Iran downloads the Prisma query engine binary. The download is often blocked or very slow, and a failed download breaks `npm ci`.
- `db push` applies whatever the schema says, with no reviewed SQL file and no history of what ran on the VPS.
- The generated client added a build step (`prisma generate`) that `typecheck`, `dev` and `build` all depended on.

## Options

1. Stay on Prisma 5 and add `prisma migrate`.
2. Move to Drizzle ORM on the `better-sqlite3` driver.
3. Use another query builder or raw SQL (Kysely, Knex, `better-sqlite3` alone).

## Comparison for this project

| Topic | Prisma 5 | Drizzle 0.45 | Better |
| --- | --- | --- | --- |
| Install and bundle size | Generated client plus a query-engine binary downloaded at install time | No generated code; `drizzle-orm` is a small library and `drizzle-kit` is one bundled dev file | Drizzle |
| From Iran | Engine binaries come from a Prisma CDN that is often blocked or slow | Nothing to download beyond the npm tarballs | Drizzle |
| Cold start | Spawns and connects to the query engine on first use | Opens one SQLite file in process; no engine | Drizzle |
| SQL transparency | SQL is hidden behind the engine | Every query builder call maps to plain SQL; `db.$client` reaches `better-sqlite3` | Drizzle |
| Type safety | Generated types cover `where`, nested `include` and `select` fully | Types come from the schema file; `sql` aggregates and custom column types are only as typed as you make them | Prisma |
| Migrations | Solid with `migrate`, but this project used `db push`, which has no SQL files | `generate` writes reviewable SQL files; `migrate` applies them and records them in the DB | Drizzle, as used here |
| Relations and nested writes | `include` and nested `create`/`update` in one call | `db.query.*.findMany({ with })` reads relations; nested writes are separate inserts inside a transaction | Prisma |
| Transactions | Async interactive transactions with timeouts | Synchronous `db.transaction((tx) => { ... })`, atomic with no timeout to tune | Drizzle for SQLite |
| Dates and bigint | `DateTime` and `BigInt` map to `Date` and `bigint` by default | Needs `customType` for millisecond dates and bigint money; built-in SQLite `integer` has no bigint mode | Prisma |
| Studio | Prisma Studio, fully local | Drizzle Studio; the UI is loaded from the web, so it can be slow on a filtered connection | Prisma |
| Maturity and ecosystem | Very large user base, many examples, stable API | Younger; API still on 0.x | Prisma |
| Docs | Complete and polished | Good reference, thinner guides, frequent changes between versions | Prisma |
| Learning curve | Most agents know it well | Small API, but agents must unlearn Prisma habits | Prisma |
| Future breaking changes | 5.x is stable | 1.0 is still a release candidate and may change APIs; the caret on `0.45.x` keeps installs within 0.45 | Prisma |

Prisma is the more comfortable choice in general. Drizzle wins here because this project's pain is install reliability on a filtered network, a reviewed migration history, and a small synchronous stack on one file.

## Decision

- Use `drizzle-orm` 0.45.4, `drizzle-kit` 0.31.x and the `better-sqlite3` driver.
- The schema is TypeScript in `packages/db/src/schema.ts`. `@butane/db` exports the client as `db`, the table objects (`users`, `clients`, `sales`, `saleItems`, `cheques`, `payments`, `products`, `categories`, `tankModels`, `stockMoves`), row types and the drizzle operators.
- Column types are custom types that keep the exact tables and columns Prisma created: table names `"User"`, `"Client"` and so on, dates as integer milliseconds, booleans as 0/1, money as `BIGINT` read as JS `bigint`. Existing `data.db` files need no data migration.
- Schema changes: edit `schema.ts`, run `npm run db:generate`, read the SQL in `packages/db/drizzle/`, then run `npm run db:migrate`. `npm run db:studio` opens Drizzle Studio. `npm run seed` is unchanged.
- `prisma` and `@prisma/client` are removed, and so is the `prisma generate` postinstall step.

## Consequences

- `npm install` and `npm ci` no longer download engine binaries. `typecheck`, `dev` and `build` have no client-generation dependency.
- Every schema change is a committed SQL file, and the VPS applies exactly what was reviewed locally. SQLite cannot alter a column in place, so some changes rebuild the table; the generated SQL must be read for `DROP TABLE` and data loss before it is applied.
- Nested writes take more code: insert the parent, then the children, inside one synchronous transaction.
- Millisecond dates and bigint money depend on the custom column types in `schema.ts`. New columns must reuse `datetime`, `bool` and `rial`; a plain `integer()` returns a JS `number`.
- Agents that default to Prisma syntax need the examples in the `add-page` skill.
- Upgrading to Drizzle 1.0 later is a separate decision with its own migration pass.
