import { defineConfig } from 'drizzle-kit'

const url = (process.env.DATABASE_URL || 'file:./data.db').replace(/^file:/, '')

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/schema.ts',
  out: './drizzle',
  dbCredentials: { url: url.startsWith('/') ? url : `./prisma/${url}` },
})
