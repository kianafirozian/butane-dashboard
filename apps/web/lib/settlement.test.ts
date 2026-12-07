import { expect, test } from 'vitest'
import { clients, db, eq, payments, sales } from '@butane/db'
import { syncSettlement } from './settlement'

function newClient() {
  return db.insert(clients).values({ name: 'مشتری تست', phone: '09120000000' }).returning().get()
}

function newGasSale(clientId: number, total: bigint) {
  return db
    .insert(sales)
    .values({ clientId, type: 'GAS', status: 'DELIVERED', gasKg: 10, gasRate: BigInt(100), total })
    .returning()
    .get()
}

function settlementRows(saleId: number) {
  return db
    .select()
    .from(payments)
    .where(eq(payments.saleId, saleId))
    .all()
    .filter((p) => p.kind === 'SETTLEMENT')
}

test('settling twice in two requests keeps one payment', () => {
  const client = newClient()
  const sale = newGasSale(client.id, BigInt(500_000))

  db.transaction((tx) => syncSettlement(tx, sale, 'SETTLED'))
  db.transaction((tx) => syncSettlement(tx, sale, 'SETTLED'))

  const rows = settlementRows(sale.id)
  expect(rows).toHaveLength(1)
  expect(rows[0]?.amount).toBe(BigInt(500_000))
})

test('un-settling removes the settlement payment', () => {
  const client = newClient()
  const sale = newGasSale(client.id, BigInt(300_000))

  db.transaction((tx) => {
    syncSettlement(tx, sale, 'SETTLED')
    syncSettlement(tx, sale, 'DELIVERED')
  })

  expect(settlementRows(sale.id)).toHaveLength(0)
})

test('re-settling with a new total updates the same row', () => {
  const client = newClient()
  const sale = newGasSale(client.id, BigInt(300_000))

  db.transaction((tx) => {
    syncSettlement(tx, sale, 'SETTLED')
    syncSettlement(tx, sale, 'SETTLED', BigInt(400_000))
  })

  const rows = settlementRows(sale.id)
  expect(rows).toHaveLength(1)
  expect(rows[0]?.amount).toBe(BigInt(400_000))
})

test('a manual payment with the settlement note is left alone', () => {
  const client = newClient()
  const sale = newGasSale(client.id, BigInt(200_000))
  db.insert(payments)
    .values({ clientId: client.id, amount: BigInt(200_000), method: 'CASH', note: 'تسویه گاز' })
    .run()

  db.transaction((tx) => {
    syncSettlement(tx, sale, 'SETTLED')
    syncSettlement(tx, sale, 'DELIVERED')
  })

  const rows = db.select().from(payments).where(eq(payments.clientId, client.id)).all()
  expect(rows).toHaveLength(1)
  expect(rows[0]?.kind).toBe('MANUAL')
})
