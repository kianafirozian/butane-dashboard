import { beforeEach, expect, test, vi } from 'vitest'
import { categories, db, eq, products, tankModels } from '@butane/db'
import { enDigits, fmtJFa } from '@butane/shared/format'
import { formatRegisteredAt, parseRegisteredAt, resolveRegisteredAt } from './inventory-time'

const redirectState = vi.hoisted(() => ({ url: '' }))

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    redirectState.url = url
    throw new Error('NEXT_REDIRECT')
  },
}))

vi.mock('@/lib/auth', () => ({ requireUser: async () => ({ id: 1, role: 'OWNER' }) }))

vi.mock('@/lib/form', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/form')>()
  return { ...actual, refreshAll: () => {} }
})

import { saveProductAction } from '../app/(app)/inventory/actions'

let seq = 0

function productForm(categoryId: number, overrides: Record<string, string> = {}) {
  seq += 1
  const fd = new FormData()
  fd.set('name', `کالای تست ${Date.now()}-${seq}`)
  fd.set('categoryId', String(categoryId))
  fd.set('salePrice', '1000')
  fd.set('purchasePrice', '500')
  fd.set('stock', '2')
  fd.set('lowStock', '1')
  for (const [key, value] of Object.entries(overrides)) fd.set(key, value)
  return fd
}

async function submit(fd: FormData) {
  redirectState.url = ''
  try {
    await saveProductAction(fd)
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'NEXT_REDIRECT') throw error
  }
  return redirectState.url
}

function tankCategory() {
  const found = db.select().from(categories).where(eq(categories.name, 'مخازن')).get()
  return found ?? db.insert(categories).values({ name: 'مخازن', isSystem: false }).returning().get()
}

function otherCategory() {
  seq += 1
  return db.insert(categories).values({ name: `لوازم تست ${Date.now()}-${seq}`, isSystem: false }).returning().get()
}

function remove2026Models() {
  for (const model of db.select().from(tankModels).all()) {
    if (enDigits(model.name).trim() === '2026') db.delete(tankModels).where(eq(tankModels.id, model.id)).run()
  }
}

function models2026() {
  return db.select().from(tankModels).all().filter((model) => enDigits(model.name).trim() === '2026')
}

beforeEach(() => {
  redirectState.url = ''
})

test('formatRegisteredAt uses Persian Jalali date and ASCII HH:mm', () => {
  const d = new Date(2026, 11, 23, 9, 5, 33)
  expect(formatRegisteredAt(d)).toEqual({ registeredDate: fmtJFa(d), registeredTime: '09:05' })
})

test('parseRegisteredAt accepts Latin and Persian digits and rejects bad input', () => {
  const a = parseRegisteredAt('۱۴۰۴/۰۸/۰۵', '۱۴:۰۵')
  const b = parseRegisteredAt('1404-8-5', '14:05')
  const c = parseRegisteredAt('1404.8.5', '9:05')
  expect(a).not.toBeNull()
  expect(b).not.toBeNull()
  expect(c).not.toBeNull()
  expect(formatRegisteredAt(a!).registeredDate).toBe('۱۴۰۴/۰۸/۰۵')
  expect(formatRegisteredAt(a!).registeredTime).toBe('14:05')
  expect(formatRegisteredAt(c!).registeredTime).toBe('09:05')
  expect(a!.getTime()).toBe(b!.getTime())
  expect(a!.getSeconds()).toBe(0)
  expect(a!.getMilliseconds()).toBe(0)
  for (const [date, time] of [
    ['', '09:00'],
    ['1404/08/05', ''],
    ['1404/13/01', '09:00'],
    ['1404/12/30', '09:00'],
    ['1404/08/05', '24:00'],
    ['1404/08/05', '12:60'],
    ['1404/08/05', '12:5'],
    ['abc', '09:00'],
    [null, '09:00'],
  ] as const) {
    expect(parseRegisteredAt(date, time)).toBeNull()
  }
})

test('resolveRegisteredAt defaults create to now and keeps edit exact when absent or unchanged', () => {
  const now = new Date(2026, 11, 23, 10, 20, 30, 400)
  expect(resolveRegisteredAt(null, null, null, now)).toBe(now)
  expect(resolveRegisteredAt('', '', null, now)).toBeNull()
  expect(resolveRegisteredAt('۱۴۰۴/۰۸/۰۵', null, null, now)).toBeNull()
  const current = new Date(2026, 11, 23, 9, 5, 42, 789)
  expect(resolveRegisteredAt(undefined, undefined, current, now)).toBe(current)
  const fields = formatRegisteredAt(current)
  expect(resolveRegisteredAt(fields.registeredDate, fields.registeredTime, current, now)).toBe(current)
  const changed = resolveRegisteredAt(fields.registeredDate, '09:06', current, now)
  expect(changed?.getTime()).not.toBe(current.getTime())
  expect(changed?.getSeconds()).toBe(0)
})

test('saveProductAction defaults createdAt to now on create when fields are absent', async () => {
  const category = otherCategory()
  const fd = productForm(category.id)
  const before = Date.now()
  expect(await submit(fd)).toBe('/inventory')
  const after = Date.now()
  const product = db.select().from(products).where(eq(products.name, String(fd.get('name')))).get()!
  expect(product.createdAt.getTime()).toBeGreaterThanOrEqual(before)
  expect(product.createdAt.getTime()).toBeLessThanOrEqual(after)
})

test('saveProductAction rejects invalid datetime on create and edit', async () => {
  const category = otherCategory()
  const bad = productForm(category.id, { registeredDate: '۱۴۰۴/۱۳/۰۱', registeredTime: '09:00' })
  expect(await submit(bad)).toBe('/inventory?product=new&error=datetime')
  expect(db.select().from(products).where(eq(products.name, String(bad.get('name')))).get()).toBeUndefined()
  const blank = productForm(category.id, { registeredDate: '', registeredTime: '' })
  expect(await submit(blank)).toBe('/inventory?product=new&error=datetime')

  const good = productForm(category.id)
  expect(await submit(good)).toBe('/inventory')
  const saved = db.select().from(products).where(eq(products.name, String(good.get('name')))).get()!
  const edit = productForm(category.id, {
    id: String(saved.id),
    originalStock: String(saved.stock),
    registeredDate: '1404/08/05',
    registeredTime: '25:00',
  })
  edit.set('name', saved.name)
  expect(await submit(edit)).toBe(`/inventory?product=${saved.id}&error=datetime`)
  expect(db.select().from(products).where(eq(products.id, saved.id)).get()?.createdAt.getTime()).toBe(saved.createdAt.getTime())
})

test('saveProductAction saves explicit registration time and preserves seconds when unchanged', async () => {
  const category = otherCategory()
  const fd = productForm(category.id, { registeredDate: '۱۴۰۴/۰۸/۰۵', registeredTime: '۱۴:۰۵' })
  expect(await submit(fd)).toBe('/inventory')
  const saved = db.select().from(products).where(eq(products.name, String(fd.get('name')))).get()!
  expect(formatRegisteredAt(saved.createdAt)).toEqual({ registeredDate: '۱۴۰۴/۰۸/۰۵', registeredTime: '14:05' })
  expect(saved.createdAt.getSeconds()).toBe(0)

  const exact = new Date(saved.createdAt.getFullYear(), saved.createdAt.getMonth(), saved.createdAt.getDate(), 14, 5, 43, 321)
  db.update(products).set({ createdAt: exact }).where(eq(products.id, saved.id)).run()
  const unchanged = productForm(category.id, {
    id: String(saved.id),
    originalStock: String(saved.stock),
    registeredDate: '1404/8/5',
    registeredTime: '14:05',
  })
  unchanged.set('name', saved.name)
  expect(await submit(unchanged)).toBe('/inventory')
  expect(db.select().from(products).where(eq(products.id, saved.id)).get()?.createdAt.getTime()).toBe(exact.getTime())

  const changed = productForm(category.id, {
    id: String(saved.id),
    originalStock: String(saved.stock),
    registeredDate: '1404/8/5',
    registeredTime: '14:06',
  })
  changed.set('name', saved.name)
  expect(await submit(changed)).toBe('/inventory')
  const after = db.select().from(products).where(eq(products.id, saved.id)).get()!
  expect(formatRegisteredAt(after.createdAt)).toEqual({ registeredDate: '۱۴۰۴/۰۸/۰۵', registeredTime: '14:06' })
  expect(after.createdAt.getSeconds()).toBe(0)
  expect(after.createdAt.getMilliseconds()).toBe(0)
})

test('saveProductAction preserves original createdAt on edit when both fields are absent', async () => {
  const category = otherCategory()
  const fd = productForm(category.id)
  await submit(fd)
  const saved = db.select().from(products).where(eq(products.name, String(fd.get('name')))).get()!
  const exact = new Date(2024, 0, 2, 3, 4, 5, 678)
  db.update(products).set({ createdAt: exact }).where(eq(products.id, saved.id)).run()
  const edit = productForm(category.id, { id: String(saved.id), originalStock: String(saved.stock) })
  edit.set('name', saved.name)
  expect(await submit(edit)).toBe('/inventory')
  expect(db.select().from(products).where(eq(products.id, saved.id)).get()?.createdAt.getTime()).toBe(exact.getTime())
})

test('new-2026 sentinel inserts a Persian-named model once for مخازن', async () => {
  remove2026Models()
  const tank = tankCategory()
  const first = productForm(tank.id, { tankModelId: 'new-2026' })
  expect(await submit(first)).toBe('/inventory')
  const models = models2026()
  expect(models).toHaveLength(1)
  expect(models[0]!.name).toBe('۲۰۲۶')
  const p1 = db.select().from(products).where(eq(products.name, String(first.get('name')))).get()!
  expect(p1.tankModelId).toBe(models[0]!.id)

  const second = productForm(tank.id, { tankModelId: 'new-2026' })
  expect(await submit(second)).toBe('/inventory')
  expect(models2026()).toHaveLength(1)
  const p2 = db.select().from(products).where(eq(products.name, String(second.get('name')))).get()!
  expect(p2.tankModelId).toBe(models[0]!.id)
})

test('new-2026 sentinel reuses an existing Latin 2026 model', async () => {
  remove2026Models()
  const tank = tankCategory()
  const latin = db.insert(tankModels).values({ name: '2026' }).returning().get()
  const fd = productForm(tank.id, { tankModelId: 'new-2026' })
  expect(await submit(fd)).toBe('/inventory')
  const product = db.select().from(products).where(eq(products.name, String(fd.get('name')))).get()!
  expect(product.tankModelId).toBe(latin.id)
  expect(models2026()).toHaveLength(1)
})

test('new-2026 sentinel is ignored outside مخازن', async () => {
  remove2026Models()
  const category = otherCategory()
  const fd = productForm(category.id, { tankModelId: 'new-2026' })
  expect(await submit(fd)).toBe('/inventory')
  const product = db.select().from(products).where(eq(products.name, String(fd.get('name')))).get()!
  expect(product.tankModelId).toBeNull()
  expect(models2026()).toHaveLength(0)
})

test('tank model blank clears it while an absent field keeps the existing model', async () => {
  remove2026Models()
  const tank = tankCategory()
  seq += 1
  const model = db.insert(tankModels).values({ name: `مدل تست ${Date.now()}-${seq}` }).returning().get()
  const created = productForm(tank.id, { tankModelId: String(model.id) })
  expect(await submit(created)).toBe('/inventory')
  const product = db.select().from(products).where(eq(products.name, String(created.get('name')))).get()!
  expect(product.tankModelId).toBe(model.id)

  const noField = productForm(tank.id, { id: String(product.id), originalStock: String(product.stock) })
  noField.set('name', product.name)
  expect(await submit(noField)).toBe('/inventory')
  expect(db.select().from(products).where(eq(products.id, product.id)).get()?.tankModelId).toBe(model.id)

  const blank = productForm(tank.id, { id: String(product.id), originalStock: String(product.stock), tankModelId: '' })
  blank.set('name', product.name)
  expect(await submit(blank)).toBe('/inventory')
  expect(db.select().from(products).where(eq(products.id, product.id)).get()?.tankModelId).toBeNull()
})
