'use server'

import { redirect } from 'next/navigation'
import { cheques, db, eq, payments, products, sales, sql, stockMoves, type Sale } from '@butane/db'
import { invoiceDate, resolveClient, type ClientEntry } from '../../../lib/client-entry'
import { requireUser } from '@/lib/auth'
import { syncSettlement } from '@/lib/settlement'
import { mustAffect, num, refreshAll, str } from '@/lib/form'
import { lineTotalRial, toNumber, tomanToRial } from '@butane/shared/format'

type GasStatus = NonNullable<Sale['status']>
const GAS_STATUSES = ['REQUESTED', 'DELIVERED', 'SETTLED']

export async function createGasSale(payload: ClientEntry & {
  date?: string
  kg: number
  rate: number
  showInvoice?: boolean
  status?: string
  note?: string | null
}): Promise<{ error: string } | { id: number }> {
  const user = await requireUser()
  const kg = toNumber(payload.kg)
  const rate = toNumber(payload.rate)
  const note = str(payload.note ?? null)
  const status = (GAS_STATUSES.includes(payload.status || '') ? payload.status : 'REQUESTED') as GasStatus

  const date = invoiceDate(payload.date)
  if (!date) return { error: 'تاریخ فاکتور درست نیست' }
  if (kg < 0.000001) return { error: 'کیلوگرم معتبر نیست' }
  if (kg > 1e6 || rate > 1e12) return { error: 'عدد واردشده خیلی بزرگ است' }

  const total = lineTotalRial(kg, tomanToRial(rate))

  if (total > BigInt(Number.MAX_SAFE_INTEGER)) return { error: 'جمع فاکتور بیش از حد مجاز است' }
  const id = db.transaction((tx) => {
    const client = resolveClient(tx, payload)
    if (!client) return null
    const sale = tx
      .insert(sales)
      .values({
        ...client,
        date,
        userId: user.id,
        type: 'GAS',
        status,
        gasKg: kg,
        gasRate: tomanToRial(rate),
        total,
        note,
      })
      .returning()
      .get()
    syncSettlement(tx, sale, status)
    return sale.id
  })

  if (!id) return { error: 'مشتری معتبر یا فعال نیست' }
  refreshAll()
  if (payload.showInvoice) return { id }
  redirect('/sales')
}

export async function deleteSaleAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  if (!id) redirect('/sales')
  const sale = db.transaction((tx) => {
    const sale = tx.select().from(sales).where(eq(sales.id, id)).get()
    if (!sale) return null
    // سابقه انبار حذف نمی‌شود: برای هر حرکت فروش، حرکت برگشت ثبت می‌شود
    const moves = tx.select().from(stockMoves).where(eq(stockMoves.saleId, id)).all()
    for (const m of moves) {
      tx.update(products)
        .set({ stock: sql`${products.stock} - ${m.qty}` })
        .where(eq(products.id, m.productId))
        .run()
      tx.insert(stockMoves)
        .values({ productId: m.productId, qty: -m.qty, note: `برگشت فاکتور #${id}` })
        .run()
    }
    tx.delete(payments).where(eq(payments.saleId, id)).run()
    tx.delete(cheques).where(eq(cheques.saleId, id)).run()
    mustAffect(tx.delete(sales).where(eq(sales.id, id)).run())
    return sale
  })
  if (!sale) redirect('/sales')

  refreshAll()
  redirect('/sales')
}

export async function updateGasSaleAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  const kg = num(formData.get('kg'))
  const rate = num(formData.get('rate'))
  const status = String(formData.get('status') || '') as GasStatus
  const note = str(formData.get('note'))
  if (!id) redirect('/sales')
  if (kg < 0.000001 || kg > 1e6 || rate > 1e12 || !GAS_STATUSES.includes(status)) redirect(`/sales/${id}?error=1`)

  const total = lineTotalRial(kg, tomanToRial(rate))
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) redirect(`/sales/${id}?error=1`)

  const sale = db.transaction((tx) => {
    const sale = tx.select().from(sales).where(eq(sales.id, id)).get()
    if (!sale || sale.type !== 'GAS') return null
    mustAffect(
      tx.update(sales)
        .set({ gasKg: kg, gasRate: tomanToRial(rate), total, status, note })
        .where(eq(sales.id, id))
        .run(),
    )
    syncSettlement(tx, sale, status, total)
    return sale
  })
  if (!sale) redirect('/sales')

  refreshAll()
  redirect('/sales')
}

export async function updateSaleStatusAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  const status = String(formData.get('status') || '') as GasStatus
  if (!id || !GAS_STATUSES.includes(status)) redirect('/sales')

  const note = str(formData.get('note'))

  const sale = db.transaction((tx) => {
    const sale = tx.select().from(sales).where(eq(sales.id, id)).get()
    if (!sale || sale.type !== 'GAS') return null
    mustAffect(
      tx.update(sales)
        .set({ status, ...(note ? { note } : {}) })
        .where(eq(sales.id, id))
        .run(),
    )
    syncSettlement(tx, sale, status)
    return sale
  })
  if (!sale) redirect('/sales')

  refreshAll()
  redirect('/sales')
}
