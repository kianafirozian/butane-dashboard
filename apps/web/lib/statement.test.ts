import { expect, test } from 'vitest'
import { buildStatement } from './statement'

const day = (d: number, h = 10) => new Date(2026, 11, d, h)
const B = (n: number) => BigInt(n)
const gas = (id: number, d: Date, total: number, status: 'REQUESTED' | 'DELIVERED' | 'SETTLED') =>
  ({ id, date: d, type: 'GAS' as const, status, gasKg: total / 10, gasRate: B(10), total: B(total), items: [] })

test('running balance counts back from today and skips open requests and pending cheques', () => {
  const rows = buildStatement(
    B(70),
    [gas(1, day(1), 100, 'DELIVERED'), gas(2, day(5), 40, 'REQUESTED')],
    [{ id: 1, saleId: null, date: day(3), amount: B(30), kind: 'MANUAL', note: null }],
    [{ id: 1, dueDate: day(4), amount: B(20), status: 'PENDING', note: null }],
  )
  expect(rows.map((r) => [r.key, r.tone, Number(r.after)])).toEqual([
    ['s2', 'none', 70],
    ['c1', 'none', 70],
    ['p1', 'credit', 70],
    ['s1', 'debit', 100],
  ])
})

test('a same-day settlement merges into its sale; a later one stays its own line', () => {
  const rows = buildStatement(
    B(0),
    [gas(1, day(1), 50, 'SETTLED'), gas(2, day(2), 80, 'SETTLED')],
    [
      { id: 1, saleId: 1, date: day(1, 11), amount: B(50), kind: 'SETTLEMENT', note: 'تسویه گاز' },
      { id: 2, saleId: 2, date: day(6), amount: B(80), kind: 'SETTLEMENT', note: 'تسویه گاز' },
    ],
    [],
  )
  expect(rows.map((r) => [r.key, r.tone, Number(r.after)])).toEqual([
    ['p2', 'credit', 0],
    ['s2', 'debit', 80],
    ['s1', 'none', 0],
  ])
  expect(rows[2]?.sub).toContain('تسویه شد')
})

test('a cleared cheque lowers the balance, a bounced one does not', () => {
  const rows = buildStatement(
    B(60),
    [gas(1, day(1), 100, 'DELIVERED')],
    [],
    [
      { id: 1, dueDate: day(2), amount: B(40), status: 'CLEARED', note: null },
      { id: 2, dueDate: day(3), amount: B(25), status: 'BOUNCED', note: null },
    ],
  )
  expect(rows.map((r) => [r.key, r.tone, Number(r.after)])).toEqual([
    ['c2', 'bad', 60],
    ['c1', 'credit', 60],
    ['s1', 'debit', 100],
  ])
})

test('a statement shows gas and every invoice line under the correct date', () => {
  const rows = buildStatement(
    B(0),
    [{
      id: 1, date: day(2), type: 'PACKAGE', status: null, gasKg: null, gasRate: null, total: B(50),
      items: [
        { id: 11, name: 'پکیج', qty: 1, unitPrice: B(30), lineTotal: B(30) },
        { id: 12, name: 'شیلنگ', qty: 2, unitPrice: B(10), lineTotal: B(20) },
      ],
    }, gas(2, day(3), 75, 'DELIVERED')],
    [],
    [],
  )
  expect(rows.map(row => row.date)).toEqual([day(3), day(2)])
  expect(rows[0]?.lines).toMatchObject([{ name: 'گاز', qty: 7.5, unitPrice: B(10), total: B(75) }])
  expect(rows[1]?.label).toBe('فاکتور ۲ قلمی')
  expect(rows[1]?.lines).toMatchObject([
    { name: 'پکیج', qty: 1, unitPrice: B(30), total: B(30) },
    { name: 'شیلنگ', qty: 2, unitPrice: B(10), total: B(20) },
  ])
})

test('two payments on the same day show the later-entered one first', () => {
  const rows = buildStatement(
    B(2),
    [],
    [
      { id: 7, saleId: null, date: day(3), amount: B(150), kind: 'MANUAL', note: null },
      { id: 9, saleId: null, date: day(3), amount: B(3), kind: 'MANUAL', note: null },
    ],
    [],
  )
  expect(rows.map((r) => [r.key, Number(r.after)])).toEqual([['p9', 2], ['p7', 5]])
})

test('a previous balance is the oldest row and the running balance lands on it', () => {
  const rows = buildStatement(B(70), [], [{ id: 1, saleId: null, date: day(3), amount: B(30), kind: 'MANUAL', note: null }], [], { amount: B(100), date: day(1) })
  expect(rows.map((r) => [r.key, r.tone, Number(r.after)])).toEqual([['p1', 'credit', 70], ['opening', 'debit', 100]])
})
