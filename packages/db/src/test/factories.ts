import os from 'node:os'
import { db, resolveDbPath, clients, sales, payments, cheques, type Cheque, type Client, type Sale } from '../index'

type NewSale = typeof sales.$inferInsert
type NewPayment = typeof payments.$inferInsert
type NewCheque = typeof cheques.$inferInsert

let seq = 0

export function makeClient(over: Partial<typeof clients.$inferInsert> = {}): Client {
  seq += 1
  return db.insert(clients).values({ name: `مشتری ${seq}`, phone: `0912000${seq}`, ...over }).returning().get()
}

export function makeSale(clientId: number, total: bigint, over: Partial<NewSale> = {}): Sale {
  return db.insert(sales).values({ clientId, type: 'GAS', status: 'DELIVERED', total, ...over }).returning().get()
}

export function makeInvoice(clientId: number, total: bigint, over: Partial<NewSale> = {}): Sale {
  return makeSale(clientId, total, { type: 'PRODUCT', status: null, ...over })
}

export function makePayment(clientId: number, amount: bigint, over: Partial<NewPayment> = {}) {
  return db.insert(payments).values({ clientId, amount, ...over }).returning().get()
}

export function makeCheque(clientId: number, amount: bigint, over: Partial<NewCheque> = {}): Cheque {
  return db.insert(cheques).values({ clientId, amount, dueDate: new Date(), ...over }).returning().get()
}

// Children first, so foreign keys don't block the delete. Refuses anything but a temp DB.
export function resetDb() {
  if (!resolveDbPath().startsWith(os.tmpdir())) throw new Error('resetDb: not a temp database')
  db.transaction((tx) => {
    tx.delete(cheques).run()
    tx.delete(payments).run()
    tx.delete(sales).run()
    tx.delete(clients).run()
  })
}
