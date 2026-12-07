// npm keeps drizzle-orm in packages/db/node_modules (its optional react-native peers clash
// with react 18 at the root), so the hoisted drizzle-kit can't find it. Resolve it from here.
import { registerHooks, createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

if (typeof registerHooks !== 'function') {
  console.error('drizzle-kit needs Node 22.15 or newer here (module.registerHooks).')
  process.exit(1)
}

const here = import.meta.url
const fromDb = new URL('../package.json', here).href
const requireFromDb = createRequire(fromDb)

registerHooks({
  resolve(specifier, context, next) {
    const isOrm = specifier === 'drizzle-orm' || specifier.startsWith('drizzle-orm/')
    if (isOrm && context.parentURL?.includes('/node_modules/drizzle-kit/')) {
      if (context.conditions?.includes('import')) {
        return next(specifier, { ...context, parentURL: fromDb })
      }
      const url = pathToFileURL(requireFromDb.resolve(specifier)).href
      return { url, format: 'commonjs', shortCircuit: true }
    }
    return next(specifier, context)
  },
})

const require = createRequire(here)
require(join(dirname(require.resolve('drizzle-kit')), 'bin.cjs'))
