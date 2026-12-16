import path from 'node:path'
import Database from 'better-sqlite3'
import bcrypt from 'bcryptjs'

// Same path rule as scripts/migrate.mjs. Plain SQL because this file can't import the TS schema.
const pkg = path.resolve(import.meta.dirname, '..')
const url = (process.env.DATABASE_URL || 'file:./data.db').replace(/^file:/, '')
const file = path.isAbsolute(url) ? url : path.join(pkg, 'prisma', url)

const sqlite = new Database(file)
sqlite.pragma('foreign_keys = ON')

// Stored like Prisma did: dates as epoch ms, booleans as 1/0.
const insertUser = sqlite.prepare(
  'INSERT INTO "User" (phone, passwordHash, name, role, active, createdAt) VALUES (?, ?, ?, ?, 1, ?)',
)
const findUserByPhone = sqlite.prepare('SELECT id FROM "User" WHERE phone = ?')
const insertCategory = sqlite.prepare('INSERT INTO "Category" (name, isSystem) VALUES (?, ?) ON CONFLICT(name) DO NOTHING')
const findModel = sqlite.prepare('SELECT id FROM "TankModel" WHERE name = ? LIMIT 1')
const insertModel = sqlite.prepare('INSERT INTO "TankModel" (name, brand, usage, capacity) VALUES (?, ?, ?, ?)')
const insertGasProvider = sqlite.prepare('INSERT INTO "GasProvider" (name, active, createdAt) VALUES (?, 1, ?) ON CONFLICT(name) DO NOTHING')

function main() {
  const phone = process.env.OWNER_PHONE || '09120000000'
  const password = process.env.OWNER_PASSWORD || '12345678'
  // Only create a missing owner. Existing accounts keep their active flag and password:
  // re-enabling here would undo the owner turning someone off.
  if (!findUserByPhone.get(phone)) {
    insertUser.run(phone, bcrypt.hashSync(password, 10), 'کیانا', 'OWNER', Date.now())
  }

  const familyPhones = (process.env.FAMILY_PHONES || '').split(',').map((p) => p.trim()).filter(Boolean)
  for (const fp of familyPhones) {
    if (!findUserByPhone.get(fp)) insertUser.run(fp, bcrypt.hashSync(password, 10), null, 'USER', Date.now())
  }

  const cats = [
    { name: 'مخازن', isSystem: true },
    { name: 'پکیج', isSystem: true },
    { name: 'لوازم', isSystem: true },
  ]
  for (const c of cats) {
    insertCategory.run(c.name, c.isSystem ? 1 : 0)
  }

  const models = [
    { name: 'مخزن ۴ تن', brand: 'اسه صنعت', usage: 'صنعتی', capacity: '۴۰۰۰ لیتر' },
    { name: 'مخزن ۲ تن', brand: 'شجاعی', usage: 'خانگی/تجاری', capacity: '۲۰۰۰ لیتر' },
    { name: 'مخزن ۵۰۰ گالنی', brand: null, usage: 'خانگی', capacity: '۵۰۰ گالن' },
    { name: 'مخزن ۱۰۰۰ گالنی', brand: null, usage: 'خانگی', capacity: '۱۰۰۰ گالن' },
  ]
  for (const m of models) {
    if (!findModel.get(m.name)) insertModel.run(m.name, m.brand, m.usage, m.capacity)
  }

  for (const name of ['یزدی', 'نیما', 'اسفندیار']) {
    insertGasProvider.run(name, Date.now())
  }
  return phone
}

try {
  const phone = sqlite.transaction(main)()
  console.log('Seed done. Owner:', phone)
} catch (e) {
  console.error(e)
  process.exitCode = 1
} finally {
  sqlite.close()
}
