import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'

export * from './schema'
export { and, asc, count, desc, eq, gt, gte, inArray, isNotNull, isNull, like, lt, lte, ne, not, or, sql, sum } from 'drizzle-orm'

// DATABASE_URL stays "file:./data.db" (Prisma style): relative to packages/db/prisma.
export function resolveDbPath(url = process.env.DATABASE_URL || 'file:./data.db') {
  const file = url.replace(/^file:/, '')
  if (path.isAbsolute(file)) return file
  let dir = process.cwd()
  while (!fs.existsSync(path.join(dir, 'packages/db/prisma'))) {
    const up = path.dirname(dir)
    if (up === dir) throw new Error('packages/db/prisma not found above ' + process.cwd())
    dir = up
  }
  return path.join(dir, 'packages/db/prisma', file)
}

type DB = BetterSQLite3Database<typeof schema>
const g = globalThis as unknown as { __db?: DB }

function open(): DB {
  const sqlite = new Database(resolveDbPath())
  // WAL: pages keep reading while a sale is being written. Back up with scripts/backup.mjs, never cp.
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  sqlite.pragma('busy_timeout = 5000')
  return drizzle(sqlite, { schema })
}

export const db: DB = g.__db ?? open()
if (process.env.NODE_ENV !== 'production') g.__db = db

export type Tx = Parameters<Parameters<DB['transaction']>[0]>[0]
