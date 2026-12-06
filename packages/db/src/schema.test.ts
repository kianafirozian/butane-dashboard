import Database from 'better-sqlite3'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db, clients, sales, cheques, users, eq, resolveDbPath } from './index'
import { makeClient, makeCheque, makeSale, resetDb } from './test/factories'

// A second, read-only connection shows what SQLite actually stored.
const sqlite = new Database(resolveDbPath(), { readonly: true })
afterAll(() => sqlite.close())
const raw = (sql: string, ...args: unknown[]) => sqlite.prepare(sql).get(...args) as Record<string, unknown>

beforeEach(() => {
  resetDb()
  db.delete(users).run()
})

describe('datetime columns', () => {
  it('store a Date as integer epoch ms and read it back equal', () => {
    const due = new Date('2026-03-20T23:59:59.123Z')
    const c = makeCheque(makeClient().id, BigInt(1), { dueDate: due })
    expect(raw('SELECT typeof(dueDate) AS t, dueDate AS v FROM Cheque WHERE id = ?', c.id)).toEqual({ t: 'integer', v: due.getTime() })
    const back = db.select().from(cheques).where(eq(cheques.id, c.id)).get()
    expect(back?.dueDate).toBeInstanceOf(Date)
    expect(back?.dueDate.getTime()).toBe(due.getTime())
  })

  it('fill createdAt via $defaultFn as INTEGER, never CURRENT_TIMESTAMP text', () => {
    const before = Date.now()
    const c = makeClient()
    const after = Date.now()
    const r = raw('SELECT typeof(createdAt) AS t, createdAt AS v FROM Client WHERE id = ?', c.id)
    expect(r.t).toBe('integer')
    expect(r.v).toBeGreaterThanOrEqual(before)
    expect(r.v).toBeLessThanOrEqual(after)
    expect(c.createdAt.getTime()).toBe(r.v)
  })

  it('fill Sale.date and User.createdAt as INTEGER too', () => {
    const s = makeSale(makeClient().id, BigInt(1))
    db.insert(users).values({ phone: '09120000000', passwordHash: 'x' }).run()
    expect(raw('SELECT typeof(date) AS t FROM Sale WHERE id = ?', s.id).t).toBe('integer')
    expect(raw('SELECT typeof(createdAt) AS t FROM User').t).toBe('integer')
  })
})

describe('bool columns', () => {
  it('store false/true as 0/1 and read back booleans', () => {
    const off = makeClient({ active: false })
    const on = makeClient({ active: true })
    expect(raw('SELECT active AS v, typeof(active) AS t FROM Client WHERE id = ?', off.id)).toEqual({ v: 0, t: 'integer' })
    expect(raw('SELECT active AS v FROM Client WHERE id = ?', on.id).v).toBe(1)
    expect(db.select().from(clients).where(eq(clients.id, off.id)).get()?.active).toBe(false)
    expect(db.select().from(clients).where(eq(clients.id, on.id)).get()?.active).toBe(true)
  })

  it('use the SQL default true as 1', () => {
    const c = makeClient()
    expect(raw('SELECT active AS v FROM Client WHERE id = ?', c.id).v).toBe(1)
    expect(c.active).toBe(true)
  })
})

describe('rial columns', () => {
  const cases = [BigInt(0), BigInt(1), BigInt(2) ** BigInt(31) - BigInt(1), BigInt(2) ** BigInt(31), BigInt(3_000_000_000), BigInt(9_000_000_000_000), BigInt(Number.MAX_SAFE_INTEGER)]
  it.each(cases)('read %s back as an exact bigint', (amount) => {
    const s = makeSale(makeClient().id, amount)
    const back = db.select().from(sales).where(eq(sales.id, s.id)).get()
    expect(typeof back?.total).toBe('bigint')
    expect(back?.total).toBe(amount)
    expect(raw('SELECT typeof(total) AS t FROM Sale WHERE id = ?', s.id).t).toBe('integer')
  })

  it('keep a nullable rial column null', () => {
    const s = makeSale(makeClient().id, BigInt(5), { gasRate: null })
    expect(db.select().from(sales).where(eq(sales.id, s.id)).get()?.gasRate).toBeNull()
  })
})
