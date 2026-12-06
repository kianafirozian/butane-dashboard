import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { afterAll } from 'vitest'

// Runs before each test file: a fresh migrated temp DB, set before `@butane/db` is first imported.
export const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))

const g = globalThis as unknown as { __db?: { $client: Database.Database } }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'butane-test-'))
const file = path.join(dir, 'test.db')
process.env.DATABASE_URL = `file:${file}`
delete g.__db

const sqlite = new Database(file)
migrate(drizzle(sqlite), { migrationsFolder })
sqlite.close()

afterAll(() => {
  g.__db?.$client.close()
  delete g.__db
  fs.rmSync(dir, { recursive: true, force: true })
})
