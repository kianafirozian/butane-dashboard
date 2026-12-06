import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = fileURLToPath(new URL('./migrate.mjs', import.meta.url))
const drizzleDir = fileURLToPath(new URL('../drizzle', import.meta.url))
const TABLES = ['Category', 'Cheque', 'Client', 'Payment', 'Product', 'Sale', 'SaleItem', 'StockMove', 'TankModel', 'User']

let dir: string
let file: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'butane-migrate-'))
  file = path.join(dir, 'm.db')
})
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

const run = () =>
  execFileSync(process.execPath, [script], { env: { ...process.env, DATABASE_URL: `file:${file}` }, encoding: 'utf8' })

function inspect() {
  const s = new Database(file, { readonly: true })
  try {
    const tables = (s.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((r) => r.name).sort()
    const migrations = s.prepare('SELECT hash, created_at FROM "__drizzle_migrations"').all() as { hash: string; created_at: number }[]
    const clients = (s.prepare('SELECT count(*) AS n FROM Client').get() as { n: number }).n
    return { tables, migrations, clients }
  } finally {
    s.close()
  }
}

const baseline = () => {
  const journal = JSON.parse(fs.readFileSync(path.join(drizzleDir, 'meta/_journal.json'), 'utf8'))
  const first = journal.entries[0]
  const sql = fs.readFileSync(path.join(drizzleDir, `${first.tag}.sql`), 'utf8')
  return { sql, when: first.when as number, hash: crypto.createHash('sha256').update(sql).digest('hex') }
}

describe('scripts/migrate.mjs', () => {
  it('creates every table on a fresh DB and records the baseline', () => {
    const out = run()
    expect(out).toContain('migrations up to date')
    expect(out).not.toContain('marked as applied')
    const { tables, migrations } = inspect()
    expect(tables).toEqual([...TABLES, '__drizzle_migrations'])
    expect(migrations).toHaveLength(1)
    expect(migrations[0]?.hash).toBe(baseline().hash)
  })

  it('marks the baseline as applied on a Prisma-created DB without re-running it', () => {
    const s = new Database(file)
    for (const stmt of baseline().sql.split('--> statement-breakpoint')) s.exec(stmt)
    s.prepare("INSERT INTO Client (name, phone, createdAt) VALUES ('a', '1', 0)").run()
    s.close()

    const out = run()
    expect(out).toContain('baseline 0000_baseline marked as applied')
    const { tables, migrations, clients } = inspect()
    expect(tables).toEqual([...TABLES, '__drizzle_migrations'])
    expect(migrations).toEqual([{ hash: baseline().hash, created_at: baseline().when }])
    expect(clients).toBe(1)
  })

  it('is a no-op when run twice', () => {
    run()
    const first = inspect()
    const out = run()
    expect(out).not.toContain('marked as applied')
    expect(inspect()).toEqual(first)
  })
})
