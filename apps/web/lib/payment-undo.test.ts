import { expect, test } from 'vitest'
import { auditLog, clients, db, eq, payments, sales, users } from '@butane/db'
import { UNDO_WINDOW_MS, undoPayment } from './payment-undo'

let n = 0
function newUser(role: 'OWNER' | 'USER') {
  n += 1
  return db.insert(users).values({ phone: `0939000${String(n).padStart(4, '0')}`, passwordHash: 'x', role }).returning().get()
}
const client = () => db.insert(clients).values({ name: 'تست برگشت', phone: '09120000001' }).returning().get()
function pay(clientId: number, userId: number | null, extra: Partial<typeof payments.$inferInsert> = {}) {
  return db.insert(payments).values({ clientId, userId, amount: BigInt(5_000_000), method: 'CASH', ...extra }).returning().get()
}
const exists = (id: number) => db.select().from(payments).where(eq(payments.id, id)).get() !== undefined

test('the person who entered a payment can undo it, and a copy is kept', () => {
  const u = newUser('USER')
  const p = pay(client().id, u.id)
  expect(p.createdAt).toBeInstanceOf(Date)
  expect(undoPayment(p.id, u)).toEqual({ clientId: p.clientId, amount: BigInt(5_000_000) })
  expect(exists(p.id)).toBe(false)
  const log = db.select().from(auditLog).where(eq(auditLog.entityId, p.id)).get()
  expect(log?.action).toBe('PAYMENT_UNDO')
  expect(JSON.parse(log!.detail!).amount).toBe('5000000')
})

test('another user cannot undo it; the owner can', () => {
  const author = newUser('USER')
  const p = pay(client().id, author.id)
  expect(undoPayment(p.id, newUser('USER'))).toBeNull()
  expect(exists(p.id)).toBe(true)
  expect(undoPayment(p.id, newUser('OWNER'))).not.toBeNull()
})

test('no undo after the window, for old rows, or for settlements', () => {
  const owner = newUser('OWNER')
  const c = client()
  const late = pay(c.id, owner.id)
  expect(undoPayment(late.id, owner, new Date(Date.now() + UNDO_WINDOW_MS + 1000))).toBeNull()
  const old = pay(c.id, null, { createdAt: null })
  expect(undoPayment(old.id, owner)).toBeNull()
  const sale = db.insert(sales).values({ clientId: c.id, type: 'GAS', status: 'SETTLED', total: BigInt(1) }).returning().get()
  const settle = pay(c.id, owner.id, { saleId: sale.id, kind: 'SETTLEMENT' })
  expect(undoPayment(settle.id, owner)).toBeNull()
  expect([late, old, settle].every((p) => exists(p.id))).toBe(true)
})
