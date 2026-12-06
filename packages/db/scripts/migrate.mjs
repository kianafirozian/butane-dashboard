import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'

const pkg = path.resolve(import.meta.dirname, '..')
const migrationsFolder = path.join(pkg, 'drizzle')
const url = (process.env.DATABASE_URL || 'file:./data.db').replace(/^file:/, '')
const file = path.isAbsolute(url) ? url : path.join(pkg, 'prisma', url)

const sqlite = new Database(file)
sqlite.pragma('foreign_keys = ON')

// A DB created by Prisma already has the baseline tables: record 0000 as applied instead of running it.
const hasTables = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='User'").get()
sqlite.exec('CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)')
const applied = sqlite.prepare('SELECT count(*) AS n FROM "__drizzle_migrations"').get().n
if (hasTables && applied === 0) {
  const journal = JSON.parse(fs.readFileSync(path.join(migrationsFolder, 'meta/_journal.json'), 'utf8'))
  const first = journal.entries[0]
  const query = fs.readFileSync(path.join(migrationsFolder, `${first.tag}.sql`), 'utf8')
  const hash = crypto.createHash('sha256').update(query).digest('hex')
  sqlite.prepare('INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES (?, ?)').run(hash, first.when)
  console.log(`baseline ${first.tag} marked as applied (existing Prisma database)`)
}

migrate(drizzle(sqlite), { migrationsFolder })
console.log('migrations up to date:', file)
sqlite.close()
