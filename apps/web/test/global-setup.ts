import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'

// دیتابیس تست از روی migrationهای واقعی ساخته می‌شود و در پایان پاک می‌شود
export default function setup() {
  execFileSync(process.execPath, ['packages/db/scripts/migrate.mjs'])
  const file = (process.env.DATABASE_URL || '').replace(/^file:/, '')
  return () => {
    if (file) rmSync(file, { force: true })
  }
}
