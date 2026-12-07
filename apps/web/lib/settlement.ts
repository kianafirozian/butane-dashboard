import { and, eq, payments, type Sale, type Tx } from '@butane/db'

export const SETTLE_NOTE = 'تسویه گاز'

// پرداخت‌های تسویه با kind پیدا می‌شوند، نه با متن یادداشت
export function settlementsOf(tx: Tx, saleId: number) {
  return tx
    .select()
    .from(payments)
    .where(and(eq(payments.saleId, saleId), eq(payments.kind, 'SETTLEMENT')))
    .all()
}

// یک پرداخت تسویه برای هر فروش؛ تکراری‌های قدیمی پاک و اجرای دوباره امن می‌شود
export function syncSettlement(tx: Tx, sale: Sale, status: string, amount: bigint = sale.total) {
  const [first, ...extras] = settlementsOf(tx, sale.id)
  for (const p of extras) tx.delete(payments).where(eq(payments.id, p.id)).run()
  if (status === 'SETTLED') {
    if (!first) {
      tx.insert(payments)
        .values({ clientId: sale.clientId, saleId: sale.id, amount, method: 'CASH', kind: 'SETTLEMENT', note: SETTLE_NOTE })
        .run()
    } else if (first.amount !== amount) {
      tx.update(payments).set({ amount }).where(eq(payments.id, first.id)).run()
    }
  } else if (first) {
    tx.delete(payments).where(eq(payments.id, first.id)).run()
  }
}
