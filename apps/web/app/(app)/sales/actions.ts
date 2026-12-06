'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { and, cheques, db, eq, payments, products, sales, sql, stockMoves, type Sale } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { toNumber } from '@butane/shared/format'

type GasStatus = NonNullable<Sale['status']>
const GAS_STATUSES = ['REQUESTED', 'DELIVERED', 'SETTLED']
const SETTLE_NOTE = 'تسویه گاز'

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
      .returning({ id: sales.id })
      .get()
    if (status === 'SETTLED') {
      tx.insert(payments)
        .values({ clientId, saleId: sale.id, amount: total, method: 'CASH', note: SETTLE_NOTE })
        .run()
    }
  })

  revalidatePath('/dashboard')
  revalidatePath('/sales')
  redirect('/sales')
}

export async function deleteSale(id: number) {
  await requireUser()
  const sale = await db.query.sales.findFirst({ where: eq(sales.id, id), with: { items: true } })
  if (!sale) redirect('/sales')

  db.transaction((tx) => {
    if (sale.type === 'PRODUCT') {
      for (const it of sale.items) {
        if (it.productId) {
          const p = tx.select().from(products).where(eq(products.id, it.productId)).get()
          if (p && !p.isService) {
            tx.update(products)
              .set({ stock: sql`${products.stock} + ${Math.max(1, Math.round(it.qty))}` })
              .where(eq(products.id, it.productId))
              .run()
          }
        }
      }
    }
    // One delete for all of this invoice's moves, even if a product repeats on several lines.
    tx.delete(stockMoves).where(eq(stockMoves.note, `فروش فاکتور #${sale.id}`)).run()
    tx.delete(payments).where(eq(payments.saleId, id)).run()
    tx.delete(cheques).where(eq(cheques.saleId, id)).run()
    mustAffect(tx.delete(sales).where(eq(sales.id, id)).run())
  })

  revalidatePath('/sales')
  revalidatePath('/dashboard')
  revalidatePath('/clients')
  revalidatePath('/cheques')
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

  const sale = await db.query.sales.findFirst({ where: eq(sales.id, id) })
  if (!sale || sale.type !== 'GAS') redirect('/sales')

  const total = BigInt(Math.round(kg * rate))

  db.transaction((tx) => {
    mustAffect(
      tx.update(sales)
        .set({ gasKg: kg, gasRate: BigInt(Math.round(rate)), total, status, note })
        .where(eq(sales.id, id))
        .run(),
    )
    const pay = tx
      .select()
      .from(payments)
      .where(and(eq(payments.saleId, id), eq(payments.note, SETTLE_NOTE)))
      .get()
    if (status === 'SETTLED') {
      if (pay) {
        tx.update(payments).set({ amount: total }).where(eq(payments.id, pay.id)).run()
      } else {
        tx.insert(payments)
          .values({ clientId: sale.clientId, saleId: id, amount: total, method: 'CASH', note: SETTLE_NOTE })
          .run()
      }
    } else if (pay) {
      tx.delete(payments).where(eq(payments.id, pay.id)).run()
    }
  })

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

  const sale = await db.query.sales.findFirst({ where: eq(sales.id, id) })
  if (!sale || sale.type !== 'GAS') redirect('/sales')

  const note = String(formData.get('note') || '').trim()

  db.transaction((tx) => {
    mustAffect(
      tx.update(sales)
        .set({ status, ...(note ? { note } : {}) })
        .where(eq(sales.id, id))
        .run(),
    )
    const pay = tx
      .select()
      .from(payments)
      .where(and(eq(payments.saleId, id), eq(payments.note, SETTLE_NOTE)))
      .get()
    if (status === 'SETTLED' && !pay) {
      tx.insert(payments)
        .values({ clientId: sale.clientId, saleId: id, amount: sale.total, method: 'CASH', note: SETTLE_NOTE })
        .run()
    } else if (status !== 'SETTLED' && pay) {
      tx.delete(payments).where(eq(payments.id, pay.id)).run()
    }
  })

  revalidatePath('/sales')
  revalidatePath('/dashboard')
  revalidatePath(`/clients/${sale.clientId}`)
  redirect('/sales')
}
