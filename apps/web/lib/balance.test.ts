import { expect, test } from 'vitest'
import { cheques, clients, db, eq, payments, sales } from '@butane/db'
import { clientTotals, computeBalances, saleDebts } from './balance'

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

test('payments cover the oldest sale first; open requests are not debt', async () => {
  const c = newClient()
  const first = addSale(c.id, 100, null)
  const second = addSale(c.id, 50, 'DELIVERED')
  const open = addSale(c.id, 70, 'REQUESTED')
  addPayment(c.id, 120)
  const debts = await saleDebts(c.id)
  expect(debts.get(first.id)).toBe(B(0))
  expect(debts.get(second.id)).toBe(B(30))
  expect(debts.has(open.id)).toBe(false)
})

test('a partial payment and a cleared cheque leave the rest on that sale', async () => {
  const c = newClient()
  const s = addSale(c.id, 200, null)
  addPayment(c.id, 40)
  addCheque(c.id, 100, 'PENDING')
  addCheque(c.id, 60, 'CLEARED')
  expect((await saleDebts(c.id)).get(s.id)).toBe(B(100))
})

test('a previous debt is covered before its first sale; a previous credit covers it', async () => {
  const owes = db.insert(clients).values({ name: 'قبلی بدهکار', phone: '09120000004', openingBalance: B(30) }).returning().get()
  const s1 = addSale(owes.id, 100, null)
  addPayment(owes.id, 120)
  expect((await saleDebts(owes.id)).get(s1.id)).toBe(B(10))
  const credit = db.insert(clients).values({ name: 'قبلی بستانکار', phone: '09120000005', openingBalance: B(-80) }).returning().get()
  const s2 = addSale(credit.id, 100, null)
  expect((await saleDebts(credit.id)).get(s2.id)).toBe(B(20))
})

test('a gas settlement pays its own sale, not an older one', async () => {
  const c = newClient()
  const oldSale = addSale(c.id, 100, null)
  const settled = addSale(c.id, 100, 'SETTLED')
  db.insert(payments).values({ clientId: c.id, saleId: settled.id, amount: B(100), kind: 'SETTLEMENT', note: 'تسویه گاز' }).run()
  const debts = await saleDebts(c.id)
  expect(debts.get(oldSale.id)).toBe(B(100))
  expect(debts.get(settled.id)).toBe(B(0))
})

test('an unapplied or excess settlement amount still pays other sales', async () => {
  const c = newClient()
  const first = addSale(c.id, 100, null)
  const second = addSale(c.id, 100, null)
  db.insert(payments).values({ clientId: c.id, saleId: first.id, amount: B(150), kind: 'SETTLEMENT', note: 'تسویه گاز' }).run()
  db.insert(payments).values({ clientId: c.id, saleId: null, amount: B(50), kind: 'SETTLEMENT', note: 'تسویه گاز' }).run()
  const debts = await saleDebts(c.id)
  expect(debts.get(first.id)).toBe(B(0))
  expect(debts.get(second.id)).toBe(B(0))
})

test('full credit leaves every sale at zero', async () => {
  const c = newClient()
  const a = addSale(c.id, 100, null)
  const b = addSale(c.id, 50, 'DELIVERED')
  addPayment(c.id, 500)
  const debts = await saleDebts(c.id)
  expect(debts.get(a.id)).toBe(B(0))
  expect(debts.get(b.id)).toBe(B(0))
})

test('a settled sale plus a separate cash credit is not counted twice', async () => {
  const c = newClient()
  const oldSale = addSale(c.id, 100, null)
  const settled = addSale(c.id, 100, 'SETTLED')
  db.insert(payments).values({ clientId: c.id, saleId: settled.id, amount: B(100), kind: 'SETTLEMENT', note: 'تسویه گاز' }).run()
  addPayment(c.id, 50)
  const debts = await saleDebts(c.id)
  expect(debts.get(oldSale.id)).toBe(B(50))
  expect(debts.get(settled.id)).toBe(B(0))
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
