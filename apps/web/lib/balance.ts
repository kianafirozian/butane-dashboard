import { db, clients, sales, payments, cheques, and, eq, isNotNull, isNull, ne, or, sql } from '@butane/db'

// درخواست گاز باز هنوز بدهی نیست. وضعیت فاکتورها NULL است و باید شمرده شود.
export const countedSales = or(isNull(sales.status), ne(sales.status, 'REQUESTED'))

const rialSum = (col: typeof sales.total | typeof payments.amount | typeof cheques.amount) =>
  sql<bigint>`coalesce(sum(${col}), 0)`.mapWith(BigInt)

// بدهی = حساب قبلی + فروش - نقد - چک وصول‌شده. مشتری بی‌سابقه و بی‌حساب قبلی در Map نیست.
export async function computeBalances(): Promise<Map<number, bigint>> {
  const [openG, salesG, payG, cheqG] = await Promise.all([
    db.select({ clientId: clients.id, s: clients.openingBalance }).from(clients).where(isNotNull(clients.openingBalance)),
    db.select({ clientId: sales.clientId, s: rialSum(sales.total) }).from(sales).where(countedSales).groupBy(sales.clientId),
    db.select({ clientId: payments.clientId, s: rialSum(payments.amount) }).from(payments).groupBy(payments.clientId),
    db.select({ clientId: cheques.clientId, s: rialSum(cheques.amount) }).from(cheques).where(eq(cheques.status, 'CLEARED')).groupBy(cheques.clientId),
  ])
  const bal = new Map<number, bigint>()
  for (const r of openG) bal.set(r.clientId, r.s ?? BigInt(0))
  for (const r of salesG) bal.set(r.clientId, (bal.get(r.clientId) || BigInt(0)) + r.s)
  for (const r of payG) bal.set(r.clientId, (bal.get(r.clientId) || BigInt(0)) - r.s)
  for (const r of cheqG) bal.set(r.clientId, (bal.get(r.clientId) || BigInt(0)) - r.s)
  return bal
}

export async function clientTotals(clientId: number) {
  const [[s], [p], [c]] = await Promise.all([
    db.select({ v: rialSum(sales.total) }).from(sales).where(and(eq(sales.clientId, clientId), countedSales)),
    db.select({ v: rialSum(payments.amount) }).from(payments).where(eq(payments.clientId, clientId)),
    db.select({ v: rialSum(cheques.amount) }).from(cheques).where(and(eq(cheques.clientId, clientId), eq(cheques.status, 'CLEARED'))),
  ])
  return { saleSum: s?.v ?? BigInt(0), paySum: p?.v ?? BigInt(0), cheqSum: c?.v ?? BigInt(0) }
}
