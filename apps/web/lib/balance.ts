import { db, clients, sales, payments, cheques, and, asc, eq, isNotNull, isNull, ne, or, sql } from '@butane/db'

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

// مانده هر فروش: تسویه خودش جدا، بقیه پرداخت‌ها از قدیمی‌ترین فروش کم می‌شوند. درخواست باز در Map نیست.
export async function saleDebts(clientId: number): Promise<Map<number, bigint>> {
  const client = db.select({ openingBalance: clients.openingBalance }).from(clients).where(eq(clients.id, clientId)).get()
  const opening = client?.openingBalance ?? BigInt(0)
  const counted = db
    .select({ id: sales.id, total: sales.total })
    .from(sales)
    .where(and(eq(sales.clientId, clientId), countedSales))
    .orderBy(asc(sales.date), asc(sales.id))
    .all()
  const pays = db.select({ amount: payments.amount, kind: payments.kind, saleId: payments.saleId }).from(payments).where(eq(payments.clientId, clientId)).all()
  const cleared = db.select({ v: rialSum(cheques.amount) }).from(cheques).where(and(eq(cheques.clientId, clientId), eq(cheques.status, 'CLEARED'))).get()
  const remaining = new Map<number, bigint>()
  for (const s of counted) remaining.set(s.id, s.total)
  let general = cleared?.v ?? BigInt(0)
  for (const p of pays) {
    // تسویه‌ای که فروشش نیست یا از فروش بیشتر است، مثل بقیه پرداخت‌ها بین فروش‌ها پخش می‌شود.
    if (p.kind === 'SETTLEMENT' && p.saleId !== null && remaining.has(p.saleId)) {
      const left = (remaining.get(p.saleId) ?? BigInt(0)) - p.amount
      remaining.set(p.saleId, left > BigInt(0) ? left : BigInt(0))
      if (left < BigInt(0)) general += -left
    } else {
      general += p.amount
    }
  }
  general -= opening
  if (general < BigInt(0)) general = BigInt(0)
  for (const s of counted) {
    if (general <= BigInt(0)) break
    const left = remaining.get(s.id) ?? BigInt(0)
    const paid = general < left ? general : left
    remaining.set(s.id, left - paid)
    general -= paid
  }
  return remaining
}
