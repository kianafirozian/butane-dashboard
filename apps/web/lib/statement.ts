import { faNum, fmtJFa } from '@butane/shared/format'
import { fmtJ } from '@butane/shared/jalali'

type SaleIn = {
  id: number
  date: Date
  type: import('@butane/db').Sale['type']
  status: 'REQUESTED' | 'DELIVERED' | 'SETTLED' | null
  gasKg: number | null
  gasRate: bigint | null
  total: bigint
  items: { id: number; name: string; qty: number; unitPrice: bigint; lineTotal: bigint }[]
}
type PaymentIn = { id: number; saleId: number | null; date: Date; amount: bigint; kind: 'MANUAL' | 'SETTLEMENT'; note: string | null }
type ChequeIn = { id: number; dueDate: Date; amount: bigint; status: 'PENDING' | 'CLEARED' | 'BOUNCED'; note: string | null }

// debit raises the debt, credit lowers it, none leaves it (open request, pending or bounced cheque).
export type Tone = 'debit' | 'credit' | 'none' | 'bad'
// One purchased line under a sale: what it was, how many, at what price.
export type StatementLine = { key: string; name: string; qty: number; unitPrice: bigint; total: bigint }
export type StatementRow = { key: string; date: Date; label: string; sub: string; amount: bigint; tone: Tone; after: bigint; paymentId?: number; saleId?: number; lines?: StatementLine[] }

const ZERO = BigInt(0)
const sameDay = (a: Date, b: Date) => fmtJ(a) === fmtJ(b)

function saleLabel(s: SaleIn) {
  if (s.type === 'GAS') return `گاز ${faNum(s.gasKg || 0)} کیلو`
  const first = s.items[0]?.name ?? 'فاکتور'
  return s.items.length > 1 ? `فاکتور ${faNum(s.items.length)} قلمی` : first
}

function saleLines(s: SaleIn): StatementLine[] {
  if (s.type === 'GAS') {
    return [{ key: `s${s.id}-gas`, name: 'گاز', qty: s.gasKg ?? 0, unitPrice: s.gasRate ?? ZERO, total: s.total }]
  }
  return s.items.map((it) => ({ key: `s${s.id}-i${it.id}`, name: it.name, qty: it.qty, unitPrice: it.unitPrice, total: it.lineTotal }))
}

// Newest first, each row with the balance right after it, counted back from today's balance.
// opening: the balance before the app, shown as the oldest row when the whole history fits.
export function buildStatement(
  current: bigint, sales: SaleIn[], payments: PaymentIn[], cheques: ChequeIn[],
  opening: { amount: bigint; date: Date } | null = null, limit = 40,
): StatementRow[] {
  const salesById = new Map(sales.map((s) => [s.id, s]))
  const merged = new Map<number, bigint>()
  const rows: (Omit<StatementRow, 'after'> & { effect: bigint; order: number; seq: number })[] = []

  for (const p of payments) {
    const sale = p.kind === 'SETTLEMENT' && p.saleId ? salesById.get(p.saleId) : undefined
    if (sale && sameDay(sale.date, p.date)) {
      merged.set(sale.id, (merged.get(sale.id) ?? ZERO) + p.amount)
      continue
    }
    const label = p.kind === 'SETTLEMENT' ? 'تسویه گاز' : 'دریافت نقدی'
    rows.push({ key: `p${p.id}`, paymentId: p.id, date: p.date, label, sub: fmtJFa(p.date) + (p.note && p.kind !== 'SETTLEMENT' ? `، ${p.note}` : ''), amount: p.amount, tone: 'credit', effect: -p.amount, order: 1, seq: p.id })
  }

  for (const s of sales) {
    const paid = merged.get(s.id) ?? ZERO
    const requested = s.status === 'REQUESTED'
    const settled = paid > ZERO && paid >= s.total
    const state = requested ? 'درخواست باز' : settled || s.status === 'SETTLED' ? 'تسویه شد' : s.type === 'GAS' ? 'تخلیه شد' : 'فاکتور'
    rows.push({
      key: `s${s.id}`,
      saleId: s.id,
      date: s.date,
      label: saleLabel(s),
      sub: `${fmtJFa(s.date)}، ${state}`,
      amount: s.total,
      tone: requested || settled ? 'none' : 'debit',
      effect: requested ? ZERO : s.total - paid,
      order: 0,
      seq: s.id,
      lines: saleLines(s),
    })
  }

  for (const c of cheques) {
    const state = c.status === 'CLEARED' ? 'وصول شد' : c.status === 'BOUNCED' ? 'برگشت خورد' : 'در جریان'
    rows.push({
      key: `c${c.id}`,
      date: c.dueDate,
      label: `چک، ${state}`,
      sub: `سررسید ${fmtJFa(c.dueDate)}` + (c.note ? `، ${c.note}` : ''),
      amount: c.amount,
      tone: c.status === 'CLEARED' ? 'credit' : c.status === 'BOUNCED' ? 'bad' : 'none',
      effect: c.status === 'CLEARED' ? -c.amount : ZERO,
      order: 1,
      seq: c.id,
    })
  }

  // Same day: payments and cheques above sales, then the later-entered row first.
  rows.sort((a, b) => b.date.getTime() - a.date.getTime() || b.order - a.order || b.seq - a.seq)
  let balance = current
  const out: StatementRow[] = rows.slice(0, limit).map(({ effect, order: _order, seq: _seq, ...r }) => {
    const row = { ...r, after: balance }
    balance -= effect
    return row
  })
  if (opening && opening.amount !== ZERO && rows.length < limit) {
    const a = opening.amount
    out.push({ key: 'opening', date: opening.date, label: 'حساب قبلی', sub: a > ZERO ? 'بدهکار' : 'بستانکار', amount: a > ZERO ? a : -a, tone: a > ZERO ? 'debit' : 'credit', after: a })
  }
  return out
}
