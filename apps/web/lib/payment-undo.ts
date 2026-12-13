import { auditLog, db, eq, payments } from '@butane/db'

export const UNDO_WINDOW_MS = 30 * 60 * 1000

type Who = { id: number; role: 'OWNER' | 'USER' }
type PaymentRow = { kind: 'MANUAL' | 'SETTLEMENT'; method: 'CASH' | 'CHEQUE'; saleId: number | null; userId: number | null; createdAt: Date | null }

// Only a hand-entered cash payment, within half an hour, by whoever entered it or the owner.
export function canUndoPayment(p: PaymentRow, who: Who, now = new Date()) {
  if (p.kind !== 'MANUAL' || p.method !== 'CASH' || p.saleId !== null || !p.createdAt) return false
  if (now.getTime() - p.createdAt.getTime() > UNDO_WINDOW_MS) return false
  return who.role === 'OWNER' || p.userId === who.id
}

const toJson = (row: object) => JSON.stringify(row, (_k, v) => (typeof v === 'bigint' ? String(v) : v))

// Deletes the payment and keeps a copy in AuditLog, in one transaction. Null when not allowed.
export function undoPayment(paymentId: number, who: Who, now = new Date()) {
  return db.transaction((tx) => {
    const p = tx.select().from(payments).where(eq(payments.id, paymentId)).get()
    if (!p || !canUndoPayment(p, who, now)) return null
    tx.delete(payments).where(eq(payments.id, p.id)).run()
    tx.insert(auditLog).values({ userId: who.id, action: 'PAYMENT_UNDO', entityId: p.id, detail: toJson(p) }).run()
    return { clientId: p.clientId, amount: p.amount }
  })
}
