'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { clients, db, eq, payments, products, saleItems, sales, sql, stockMoves, cheques as chequesTable, type Sale } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { parseAmount, parseJalali } from '@butane/shared/format'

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
  allowNegative?: boolean
}

// خطای قابل نمایش به کاربر؛ تراکنش را برمی‌گرداند
class FactorError extends Error {}

export async function createFactor(payload: FactorPayload): Promise<{ error?: string }> {
  const user = await requireUser()
  const { clientId, items, cashAmount, cheques, note } = payload
  const allowNegative = payload.allowNegative === true && user.role === 'OWNER'

  if (!clientId) return { error: 'مشتری را انتخاب کنید' }
  if (!items || items.length === 0) return { error: 'حداقل یک قلم به فاکتور اضافه کنید' }

  const cleanItems: { productId: number | null; name: string; qty: number; unitPrice: bigint; lineTotal: bigint }[] = []
  for (const i of items) {
    const qty = parseAmount(i.qty, 1e6)
    const price = parseAmount(i.unitPrice, 1e13)
    if (!i.name || qty === null || qty <= 0 || price === null) continue
    const unitPrice = BigInt(Math.round(price))
    cleanItems.push({ productId: i.productId || null, name: i.name, qty, unitPrice, lineTotal: BigInt(Math.round(qty * price)) })
  }
  if (cleanItems.length === 0) return { error: 'تعداد یا نام اقلام معتبر نیست' }

  const parsedCheques: { amount: bigint; dueDate: Date; note: string | null }[] = []
  for (const c of cheques) {
    const amount = parseAmount(c.amount, 1e15)
    if (!amount) continue
    const due = parseJalali(c.due)
    if (!due) return { error: `تاریخ سررسید چک معتبر نیست: ${c.due}` }
    parsedCheques.push({ amount: BigInt(Math.round(amount)), dueDate: due, note: c.note || null })
  }
  const cash = parseAmount(cashAmount ?? 0, 1e15)
  if (cash === null) return { error: 'مبلغ نقدی معتبر نیست' }

  const total = cleanItems.reduce((a, i) => a + i.lineTotal, BigInt(0))

  let sale: Sale
  try {
    sale = db.transaction((tx) => {
      const client = tx.select().from(clients).where(eq(clients.id, clientId)).get()
      if (!client || !client.active) throw new FactorError('مشتری معتبر یا فعال نیست')

      const sale = tx.insert(sales).values({ clientId, userId: user.id, type: 'PRODUCT', total, note: note || null }).returning().get()
      for (const i of cleanItems) {
        tx.insert(saleItems)
          .values({ saleId: sale.id, productId: i.productId, name: i.name, qty: i.qty, unitPrice: i.unitPrice, lineTotal: i.lineTotal })
          .run()
        if (!i.productId) continue
        const product = tx.select().from(products).where(eq(products.id, i.productId)).get()
        if (!product || !product.active) throw new FactorError('کالای انتخاب‌شده معتبر یا فعال نیست')
        if (product.isService) continue
        if (!Number.isInteger(i.qty)) throw new FactorError(`تعداد «${product.name}» باید عدد صحیح باشد`)
        if (!allowNegative && product.stock < i.qty) throw new FactorError(`موجودی «${product.name}» کافی نیست`)
        tx.update(products).set({ stock: sql`${products.stock} - ${i.qty}` }).where(eq(products.id, product.id)).run()
        tx.insert(stockMoves)
          .values({ productId: product.id, saleId: sale.id, qty: -i.qty, note: `فروش فاکتور #${sale.id}` })
          .run()
      }
      for (const c of parsedCheques) {
        tx.insert(chequesTable).values({ clientId, saleId: sale.id, amount: c.amount, dueDate: c.dueDate, note: c.note }).run()
      }
      if (cash > 0) {
        tx.insert(payments).values({ clientId, saleId: sale.id, amount: BigInt(Math.round(cash)), method: 'CASH', note: 'نقدی فاکتور' }).run()
      }
      return sale
    })
  } catch (e) {
    if (e instanceof FactorError) return { error: e.message }
    throw e
  }

  revalidatePath('/dashboard')
  revalidatePath('/clients')
  revalidatePath('/inventory')
  redirect(`/factor/${sale.id}`)
}
