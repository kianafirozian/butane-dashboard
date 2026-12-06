import { defineProject } from 'vitest/config'

export default defineProject({
  test: {
    name: 'shared',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // The business runs on Tehran time; pin it so Jalali dates and day counts are deterministic.
    env: { TZ: 'Asia/Tehran' },
  },
})
