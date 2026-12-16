import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'

// هر اجرا یک فایل SQLite موقت جدا؛ تست‌ها به data.db دست نمی‌زنند
const dbFile = join(tmpdir(), `shoale-test-${Date.now()}.db`)
process.env.DATABASE_URL = `file:${dbFile}`
process.env.TZ = 'Asia/Tehran'

export default defineConfig({
  resolve: {
    alias: {
      '@butane/db': join(import.meta.dirname, 'packages/db/src/index.ts'),
      '@': join(import.meta.dirname, 'apps/web'),
    },
  },
  test: {
    include: ['apps/web/**/*.test.ts', 'packages/**/src/*.test.ts'],
    globalSetup: ['apps/web/test/global-setup.ts'],
    // یک فایل SQLite مشترک؛ اجرای هم‌زمان فایل‌ها قفل دیتابیس می‌سازد
    fileParallelism: false,
    env: { DATABASE_URL: `file:${dbFile}`, TZ: 'Asia/Tehran' },
  },
})
