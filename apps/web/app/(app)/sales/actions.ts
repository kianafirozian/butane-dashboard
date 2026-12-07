'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { cheques, db, eq, payments, products, sales, sql, stockMoves, type Sale } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { syncSettlement } from '@/lib/settlement'
import { toNumber } from '@butane/shared/format'

type GasStatus = NonNullable<Sale['status']>
const GAS_STATUSES = ['REQUESTED', 'DELIVERED', 'SETTLED']

// Prisma's update/delete threw on a missing row; keep that.
function mustAffect(r: { changes: number }) {
  if (r.changes === 0) throw new Error('Record to update or delete not found')
}

export async function createGasSale(payload: {
  clientId: number
  kg: number
  rate: number
  status?: string
  note?: string | null
}): Promise<{ error?: string }> {
  const user = await requireUser()
  const clientId = Number(payload.clientId) || 0
  const kg = toNumber(payload.kg)
  const rate = toNumber(payload.rate)
  const note = payload.note || null
  const status = (GAS_STATUSES.includes(payload.status || '') ? payload.status : 'REQUESTED') as GasStatus

  if (!clientId) return { error: 'مشتری را انتخاب کنید' }
  if (kg <= 0) return { error: 'کیلوگرم معتبر نیست' }
  if (kg > 1e6 || rate > 1e12) return { error: 'عدد واردشده خیلی بزرگ است' }

  const total = BigInt(Math.round(kg * rate))

  db.transaction((tx) => {
    const sale = tx
      .insert(sales)
      .values({
        clientId,
        userId: user.id,
        type: 'GAS',
        status,
        gasKg: kg,
        gasRate: BigInt(Math.round(rate)),
        total,
        note,
      })
      .returning()
      .get()
    syncSettlement(tx, sale, status)
  })

  revalidatePath('/dashboard')
  revalidatePath('/sales')
  redirect('/sales')
}

export async function deleteSale(id: number) {
  await requireUser()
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

  revalidatePath('/sales')
  revalidatePath('/dashboard')
  revalidatePath('/clients')
  revalidatePath('/cheques')
  revalidatePath('/inventory')
  redirect('/sales')
}

export async function updateGasSaleAction(formData: FormData) {
  await requireUser()
  const id = Number(formData.get('id')) || 0
  const kg = toNumber(formData.get('kg'))
  const rate = toNumber(formData.get('rate'))
  const status = String(formData.get('status') || '') as GasStatus
  const note = String(formData.get('note') || '').trim() || null
  if (!id) redirect('/sales')
  if (kg <= 0 || kg > 1e6 || rate > 1e12 || !GAS_STATUSES.includes(status)) redirect(`/sales/${id}?error=1`)

  const total = BigInt(Math.round(kg * rate))

  const sale = db.transaction((tx) => {
    const sale = tx.select().from(sales).where(eq(sales.id, id)).get()
    if (!sale || sale.type !== 'GAS') return null
    mustAffect(
      tx.update(sales)
        .set({ gasKg: kg, gasRate: BigInt(Math.round(rate)), total, status, note })
        .where(eq(sales.id, id))
        .run(),
    )
    syncSettlement(tx, sale, status, total)
    return sale
  })
  if (!sale) redirect('/sales')

  revalidatePath('/sales')
  revalidatePath('/dashboard')
  revalidatePath(`/clients/${sale.clientId}`)
  redirect('/sales')
}

export async function updateSaleStatusAction(formData: FormData) {
  await requireUser()
  const id = Number(formData.get('id')) || 0
  const status = String(formData.get('status') || '') as GasStatus
  if (!id || !GAS_STATUSES.includes(status)) redirect('/sales')

  const note = String(formData.get('note') || '').trim()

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

  revalidatePath('/sales')
  revalidatePath('/dashboard')
  revalidatePath(`/clients/${sale.clientId}`)
  redirect('/sales')
}
