import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// یک فایل .env مشترک در ریشه‌ی مونوریپو
const rootEnv = resolve(dirname(fileURLToPath(import.meta.url)), '../../.env')
try {
  process.loadEnvFile(rootEnv)
} catch {
  // فایل .env وجود ندارد؛ از متغیرهای محیط استفاده می‌شود
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@butane/db', '@butane/shared'],
  experimental: { serverComponentsExternalPackages: ['better-sqlite3'] },
}
export default nextConfig
