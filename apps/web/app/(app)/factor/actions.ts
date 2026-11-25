'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { parseJalali } from '@butane/shared/format'

export type FactorItemPayload = {
  productId?: number | null
  name: string
  qty: number
  unitPrice: number // ریال
}

export type FactorChequePayload = {
  amount: number // ریال
  due: string // شمسی مثل 1405/9/10
  note?: string | null
}

export type FactorPayload = {
  clientId: number
  items: FactorItemPayload[]
  cashAmount: number // ریال
  cheques: FactorChequePayload[]
  note?: string | null
}

export async function createFactor(payload: FactorPayload): Promise<{ error?: string }> {
  const user = await requireUser()
  const { clientId, items, cashAmount, cheques, note } = payload

  if (!clientId) return { error: 'مشتری را انتخاب کنید' }
  if (!items || items.length === 0) return { error: 'حداقل یک قلم به فاکتور اضافه کنید' }

  const cleanItems = items.filter((i) => i.name && i.qty > 0 && i.unitPrice >= 0)
  if (cleanItems.length === 0) return { error: 'تعداد یا نام اقلام معتبر نیست' }

  const parsedCheques: { amount: bigint; dueDate: Date; note: string | null }[] = []
  for (const c of cheques) {
    if (!c.amount || c.amount <= 0) continue
    const due = parseJalali(c.due)
    if (!due) return { error: `تاریخ سررسید چک معتبر نیست: ${c.due}` }
    parsedCheques.push({ amount: BigInt(Math.round(c.amount)), dueDate: due, note: c.note || null })
  }
  if (cashAmount < 0) return { error: 'مبلغ نقدی معتبر نیست' }

  const total = cleanItems.reduce((a, i) => a + Math.round(i.qty * i.unitPrice), 0)

  const sale = await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.create({
      data: {
        clientId,
        userId: user.id,
        type: 'PRODUCT',
        total: BigInt(total),
        note: note || null,
      },
    })
    for (const i of cleanItems) {
      const lineTotal = BigInt(Math.round(i.qty * i.unitPrice))
      await tx.saleItem.create({
        data: {
          saleId: sale.id,
          productId: i.productId || null,
          name: i.name,
          qty: i.qty,
          unitPrice: BigInt(Math.round(i.unitPrice)),
          lineTotal,
        },
      })
      if (i.productId) {
        const product = await tx.product.findUnique({ where: { id: i.productId } })
        if (product && !product.isService) {
          await tx.product.update({ where: { id: i.productId }, data: { stock: { decrement: Math.max(1, Math.round(i.qty)) } } })
          await tx.stockMove.create({
            data: { productId: i.productId, qty: -Math.max(1, Math.round(i.qty)), note: `فروش فاکتور #${sale.id}` },
          })
        }
      }
    }
    for (const c of parsedCheques) {
      await tx.cheque.create({ data: { clientId, saleId: sale.id, amount: c.amount, dueDate: c.dueDate, note: c.note } })
    }
    if (cashAmount > 0) {
      await tx.payment.create({
        data: { clientId, saleId: sale.id, amount: BigInt(Math.round(cashAmount)), method: 'CASH', note: 'نقدی فاکتور' },
      })
    }
    return sale
  })

  revalidatePath('/dashboard')
  revalidatePath('/clients')
  redirect(`/factor/${sale.id}`)
}
