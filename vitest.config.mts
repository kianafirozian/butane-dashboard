import { defineConfig } from 'vitest/config'

// One `npm test` runs every workspace's tests; each project has its own vitest.config.ts.
export default defineConfig({
  test: {
    projects: ['packages/shared', 'packages/db', 'apps/web'],
    coverage: {
      provider: 'v8',
      include: ['packages/shared/src/**', 'packages/db/src/**', 'apps/web/lib/**'],
      exclude: ['**/*.test.ts'],
    },
  },
})
