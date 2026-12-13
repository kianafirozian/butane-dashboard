import { expect, test } from 'vitest'
import { cheques, clients, db, eq, payments, sales } from '@butane/db'
import { clientTotals, computeBalances } from './balance'

const B = (n: number) => BigInt(n)

function newClient() {
  return db.insert(clients).values({ name: 'مشتری تست', phone: '09120000000' }).returning().get()
}

function addSale(clientId: number, total: number, status: 'REQUESTED' | 'DELIVERED' | 'SETTLED' | null) {
  return db
    .insert(sales)
    .values({ clientId, type: status === null ? 'PRODUCT' : 'GAS', status, gasKg: status === null ? null : 10, total: B(total) })
    .returning()
    .get()
}

function addPayment(clientId: number, amount: number, saleId: number | null = null) {
  return db.insert(payments).values({ clientId, saleId, amount: B(amount), method: 'CASH' }).returning().get()
}

function addCheque(clientId: number, amount: number, status: 'PENDING' | 'CLEARED' | 'BOUNCED') {
  return db.insert(cheques).values({ clientId, amount: B(amount), dueDate: new Date(), status }).returning().get()
}

async function balanceOf(clientId: number) {
  return (await computeBalances()).get(clientId) ?? B(0)
}

test('an equipment invoice with NULL status counts', async () => {
  const c = newClient()
  addSale(c.id, 100, null)
  expect(await balanceOf(c.id)).toBe(B(100))
  expect((await clientTotals(c.id)).saleSum).toBe(B(100))
})

test('gas counts only after delivery', async () => {
  const c = newClient()
  addSale(c.id, 50, 'REQUESTED')
  expect(await balanceOf(c.id)).toBe(B(0))
  addSale(c.id, 60, 'DELIVERED')
  expect(await balanceOf(c.id)).toBe(B(60))
  addSale(c.id, 70, 'SETTLED')
  expect(await balanceOf(c.id)).toBe(B(130))
})

test('settle then un-settle', async () => {
  const c = newClient()
  const s = addSale(c.id, 100, 'DELIVERED')
  const p = addPayment(c.id, 100, s.id)
  expect(await balanceOf(c.id)).toBe(B(0))
  db.delete(payments).where(eq(payments.id, p.id)).run()
  expect(await balanceOf(c.id)).toBe(B(100))
})

test('a partial payment leaves the rest as debt', async () => {
  const c = newClient()
  addSale(c.id, 100, 'DELIVERED')
  addPayment(c.id, 40)
  expect(await balanceOf(c.id)).toBe(B(60))
})

test('only cleared cheques reduce the balance', async () => {
  const c = newClient()
  addSale(c.id, 200, 'DELIVERED')
  addCheque(c.id, 100, 'PENDING')
  addCheque(c.id, 30, 'CLEARED')
  addCheque(c.id, 20, 'BOUNCED')
  expect(await balanceOf(c.id)).toBe(B(170))
})

test('overpayment leaves the client in credit', async () => {
  const c = newClient()
  addSale(c.id, 50, 'DELIVERED')
  addPayment(c.id, 80)
  expect(await balanceOf(c.id)).toBe(B(-30))
})

test('a new client with no history and no previous balance has no account yet', async () => {
  const c = newClient()
  expect((await computeBalances()).has(c.id)).toBe(false)
})

test('the previous balance is the starting point; 0 means settled on purpose', async () => {
  const owes = db.insert(clients).values({ name: 'قبلی', phone: '09120000002', openingBalance: B(500) }).returning().get()
  addPayment(owes.id, 200)
  expect(await balanceOf(owes.id)).toBe(B(300))
  const settled = db.insert(clients).values({ name: 'تسویه', phone: '09120000003', openingBalance: B(0) }).returning().get()
  const m = await computeBalances()
  expect(m.has(settled.id)).toBe(true)
  expect(m.get(settled.id)).toBe(B(0))
  const credit = db.insert(clients).values({ name: 'بستانکار', phone: '09120000004', openingBalance: B(-80) }).returning().get()
  expect(await balanceOf(credit.id)).toBe(B(-80))
})
