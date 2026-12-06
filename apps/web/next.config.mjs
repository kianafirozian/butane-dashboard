import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const monorepoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

// یک فایل .env مشترک در ریشه‌ی مونوریپو
try {
  process.loadEnvFile(resolve(monorepoRoot, '.env'))
} catch {
  // فایل .env وجود ندارد؛ از متغیرهای محیط استفاده می‌شود
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@butane/db', '@butane/shared'],
  serverExternalPackages: ['better-sqlite3'],
  turbopack: { root: monorepoRoot },
  outputFileTracingRoot: monorepoRoot,
  // The repo has its own AGENTS.md; don't let `next dev` write one or nudge upgrades.
  agentRules: false,
  experimental: { agentUpgrade: false },
}
export default nextConfig
