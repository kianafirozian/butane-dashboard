'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'

const GAS_STATUSES = ['REQUESTED', 'DELIVERED', 'SETTLED']
const SETTLE_NOTE = 'تسویه گاز'

export async function createGasSale(payload: {
  clientId: number
  kg: number
  rate: number
  status?: string
  note?: string | null
}): Promise<{ error?: string }> {
  const user = await requireUser()
  const clientId = Number(payload.clientId) || 0
  const kg = Number(payload.kg) || 0
  const rate = Number(payload.rate) || 0
  const note = payload.note || null
  const status = GAS_STATUSES.includes(payload.status || '') ? (payload.status as string) : 'REQUESTED'

  if (!clientId) return { error: 'مشتری را انتخاب کنید' }
  if (kg <= 0) return { error: 'کیلوگرم معتبر نیست' }
  if (rate < 0) return { error: 'نرخ معتبر نیست' }

  const total = BigInt(Math.round(kg * rate))

  await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.create({
      data: {
        clientId,
        userId: user.id,
        type: 'GAS',
        status,
        gasKg: kg,
        gasRate: BigInt(Math.round(rate)),
        total,
        note,
      },
    })
    if (status === 'SETTLED') {
      await tx.payment.create({
        data: { clientId, saleId: sale.id, amount: total, method: 'CASH', note: SETTLE_NOTE },
      })
    }
  })

  revalidatePath('/dashboard')
  revalidatePath('/sales')
  redirect('/sales')
}

export async function deleteSale(id: number) {
  await requireUser()
  const sale = await prisma.sale.findUnique({ where: { id }, include: { items: true } })
  if (!sale) redirect('/sales')

  await prisma.$transaction(async (tx) => {
    if (sale.type === 'PRODUCT') {
      for (const it of sale.items) {
        if (it.productId) {
          const p = await tx.product.findUnique({ where: { id: it.productId } })
          if (p && !p.isService) {
            await tx.product.update({
              where: { id: it.productId },
              data: { stock: { increment: Math.max(1, Math.round(it.qty)) } },
            })
            await tx.stockMove.deleteMany({
              where: { productId: it.productId, note: `فروش فاکتور #${sale.id}` },
            })
          }
        }
      }
    }
    await tx.payment.deleteMany({ where: { saleId: id } })
    await tx.cheque.deleteMany({ where: { saleId: id } })
    await tx.sale.delete({ where: { id } })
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
  const kg = Number(String(formData.get('kg') || '').replace(/[^\d.]/g, '')) || 0
  const rate = Number(String(formData.get('rate') || '').replace(/[^\d.]/g, '')) || 0
  const status = String(formData.get('status') || '')
  const note = String(formData.get('note') || '').trim() || null
  if (!id || kg <= 0 || rate < 0 || !GAS_STATUSES.includes(status)) redirect(`/sales/${id}?error=1`)

  const sale = await prisma.sale.findUnique({ where: { id } })
  if (!sale || sale.type !== 'GAS') redirect('/sales')

  const total = BigInt(Math.round(kg * rate))

  await prisma.$transaction(async (tx) => {
    await tx.sale.update({
      where: { id },
      data: { gasKg: kg, gasRate: BigInt(Math.round(rate)), total, status, note },
    })
    const pay = await tx.payment.findFirst({ where: { saleId: id, note: SETTLE_NOTE } })
    if (status === 'SETTLED') {
      if (pay) {
        await tx.payment.update({ where: { id: pay.id }, data: { amount: total } })
      } else {
        await tx.payment.create({
          data: { clientId: sale.clientId, saleId: id, amount: total, method: 'CASH', note: SETTLE_NOTE },
        })
      }
    } else if (pay) {
      await tx.payment.delete({ where: { id: pay.id } })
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
  const status = String(formData.get('status') || '')
  if (!id || !GAS_STATUSES.includes(status)) redirect('/sales')

  const sale = await prisma.sale.findUnique({ where: { id } })
  if (!sale || sale.type !== 'GAS') redirect('/sales')

  const note = String(formData.get('note') || '').trim()

  await prisma.$transaction(async (tx) => {
    await tx.sale.update({
      where: { id },
      data: { status, ...(note ? { note } : {}) },
    })
    const pay = await tx.payment.findFirst({ where: { saleId: id, note: SETTLE_NOTE } })
    if (status === 'SETTLED' && !pay) {
      await tx.payment.create({
        data: { clientId: sale.clientId, saleId: id, amount: sale.total, method: 'CASH', note: SETTLE_NOTE },
      })
    } else if (status !== 'SETTLED' && pay) {
      await tx.payment.delete({ where: { id: pay.id } })
    }
  })

  revalidatePath('/sales')
  revalidatePath('/dashboard')
  revalidatePath(`/clients/${sale.clientId}`)
  redirect('/sales')
}
