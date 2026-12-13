import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'

// Consistent copy through SQLite's backup API (safe with WAL), then an integrity check of the copy.
const pkg = path.resolve(import.meta.dirname, '..')
const url = (process.env.DATABASE_URL || 'file:./data.db').replace(/^file:/, '')
const file = path.isAbsolute(url) ? url : path.join(pkg, 'prisma', url)
const out = process.argv[2]
if (!out) throw new Error('usage: backup.mjs <output file>')
if (!fs.existsSync(file)) {
  console.log('no database to back up:', file)
  process.exit(0)
}

const src = new Database(file, { readonly: true, fileMustExist: true })
await src.backup(out)
src.close()

const copy = new Database(out, { readonly: true })
const result = copy.pragma('integrity_check', { simple: true })
copy.close()
if (result !== 'ok') {
  fs.rmSync(out, { force: true })
  console.error('integrity check failed on the backup copy:', result)
  process.exit(1)
}
console.log('backup ok:', out)
