import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// یک فایل .env مشترک در ریشه‌ی مونوریپو
const rootEnv = resolve(dirname(fileURLToPath(import.meta.url)), '../../.env')
try {
  process.loadEnvFile(rootEnv)
} catch {
  // فایل .env وجود ندارد؛ از متغیرهای محیط استفاده می‌شود
}

// Jalali dates, "today" and month ranges use local time; a UTC server would shift late-night sales.
process.env.TZ ||= 'Asia/Tehran'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // A second dev server (another agent, a demo DB) needs its own build folder.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  transpilePackages: ['@butane/db', '@butane/shared'],
  experimental: { serverComponentsExternalPackages: ['better-sqlite3'] },
}
export default nextConfig
