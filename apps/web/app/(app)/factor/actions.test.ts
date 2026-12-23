import { fmtJFa } from '@butane/shared/format'
import { expect, test, vi } from 'vitest'
import { categories, clients, db, eq, products, sales } from '@butane/db'
import { tankExtras } from '@/lib/tank-receipt'
import { createFactor } from './actions'

vi.mock('@/lib/auth', () => ({ requireUser: async () => ({ id: 1, role: 'USER' }) }))
vi.mock('@/lib/form', () => ({ refreshAll: vi.fn() }))

function fixture(name: string) {
  const client = db.insert(clients).values({ name, phone: '123' }).returning().get()
  const category = db.insert(categories).values({ name }).returning().get()
  const product = db.insert(products).values({ name, categoryId: category.id, stock: 2 }).returning().get()
  const item = { name, productId: product.id, qty: 2, unitPrice: 500 }
  return { clientId: client.id, item }
}

test('package returns the printable sale id and only moves inventory for catalog rows', async () => {
  const { clientId, item } = fixture('پکیج')
  const result = await createFactor({
    type: 'PACKAGE', clientId, clientPhone: '۰۲۱-۱۲۳۴۵۶۷۸',
    items: [item, { name: 'نصب', qty: 1.5, unitPrice: 200 }],
  })
  if ('error' in result) throw Error(result.error)
  const invoice = await db.query.sales.findFirst({
    where: eq(sales.id, result.id), with: { items: true, stockMoves: true, payments: true, cheques: true },
  })
  expect(invoice).toMatchObject({ type: 'PACKAGE', total: BigInt(13000), clientId })
  expect(invoice?.items).toHaveLength(2)
  expect(invoice?.stockMoves).toMatchObject([{ qty: -2, productId: item.productId }])
  expect(invoice?.invoicePhone).toBe('02112345678')
  expect(db.select().from(clients).where(eq(clients.id, clientId)).get()?.phone).toBe('123')
  expect(invoice?.payments).toEqual([])
  expect(invoice?.cheques).toEqual([])
  expect(invoice?.note).toBeNull()
})

test('insufficient stock on a later tank row rolls back the whole invoice', async () => {
  const { clientId, item } = fixture('مخزن')
  const result = await createFactor({
    type: 'TANK', clientId, items: [item, item], allowNegative: true,
  })
  expect(result).toHaveProperty('error')
  expect(db.select().from(sales).where(eq(sales.clientId, clientId)).all()).toHaveLength(0)
  expect(db.select().from(products).where(eq(products.id, item.productId)).get()?.stock).toBe(2)
})

test('typed buyer, Jalali date and address stay on the invoice after the client changes', async () => {
  const result = await createFactor({
    type: 'PACKAGE', clientName: 'علي', clientPhone: '۰۹۱۲ ۱۲۳ ۴۵۶۷', clientAddress: 'کوچه دوم', date: '۱۴۰۴/۰۸/۰۵',
    items: [{ name: 'نصب', qty: 1, unitPrice: 120 }],
  })
  if ('error' in result) throw Error(result.error)
  const sale = db.select().from(sales).where(eq(sales.id, result.id)).get()!
  expect(db.select().from(clients).where(eq(clients.id, sale.clientId)).get()?.phone).toBe('09121234567')
  db.update(clients).set({ phone: '555', name: 'علی رضایی', address: 'کوچه اول' }).where(eq(clients.id, sale.clientId)).run()
  const saved = await db.query.sales.findFirst({ where: eq(sales.id, result.id) })
  expect(saved).toMatchObject({ invoiceName: 'علی', invoicePhone: '09121234567', invoiceAddress: 'کوچه دوم' })
  expect(fmtJFa(sale.date)).toBe('۱۴۰۴/۰۸/۰۵')
})

test('invalid dates and insufficient inventory leave no partial customer', async () => {
  const { item } = fixture('مخزن آزمایشی')
  const payload = { type: 'TANK' as const, clientName: 'فروش ناموفق', items: [item] }
  expect(await createFactor({ ...payload, date: '۱۴۰۴/۱۳/۰۱' })).toHaveProperty('error')
  expect(await createFactor({ ...payload, items: [item, item] })).toHaveProperty('error')
  expect(db.select().from(clients).where(eq(clients.name, payload.clientName)).get()).toBeUndefined()
})

test('tank invoice saves a catalog manual meter extra and moves stock only for the warehouse tank', async () => {
  expect(tankExtras).toHaveLength(14)
  expect(tankExtras[0]!.unit).toBe('متر')
  expect(tankExtras[3]!.unit).toBe('عدد')
  const { clientId, item } = fixture('مخزن رسید')
  const pipe = tankExtras[0]!
  const result = await createFactor({
    type: 'TANK', clientId,
    items: [item, { productId: null, name: pipe.name, qty: 2.5, unitPrice: 100 }],
  })
  if ('error' in result) throw Error(result.error)
  const invoice = await db.query.sales.findFirst({
    where: eq(sales.id, result.id), with: { items: true, stockMoves: true },
  })
  expect(invoice).toMatchObject({ type: 'TANK', total: BigInt(12500), clientId })
  expect(invoice?.items).toHaveLength(2)
  expect(invoice?.items).toMatchObject([
    { productId: item.productId, name: item.name, qty: 2, unitPrice: BigInt(5000), lineTotal: BigInt(10000) },
    { productId: null, name: pipe.name, qty: 2.5, unitPrice: BigInt(1000), lineTotal: BigInt(2500) },
  ])
  expect(invoice?.stockMoves).toMatchObject([{ qty: -2, productId: item.productId }])
  expect(db.select().from(products).where(eq(products.id, item.productId)).get()?.stock).toBe(0)
})

test('tank invoice rejects duplicate extras, manual-only extras and unknown manual items', async () => {
  const { clientId, item } = fixture('مخزن بدون افزونه')
  const pipe = tankExtras[0]!
  const piece = tankExtras[3]!
  const manual = (name: string, qty = 1) => ({ productId: null, name, qty, unitPrice: 100 })
  for (const items of [
    [item, manual(piece.name), manual(piece.name)],
    [manual(pipe.name, 2.5)],
    [item, manual('نام ناموجود')],
  ]) {
    expect(await createFactor({ type: 'TANK', clientId, items })).toHaveProperty('error')
  }
  expect(db.select().from(sales).where(eq(sales.clientId, clientId)).all()).toHaveLength(0)
  expect(db.select().from(products).where(eq(products.id, item.productId)).get()?.stock).toBe(2)
})
