'use server'

import { db, eq, payments, products, saleItems, sales, sql, stockMoves, cheques as chequesTable, type Sale } from '@butane/db'
import { invoiceDate, resolveClient, type ClientEntry } from '../../../lib/client-entry'
import { requireUser } from '@/lib/auth'
import { refreshAll } from '@/lib/form'
import { lineTotalRial, normalizeFa, parseAmount, parseJalali, tomanToRial } from '@butane/shared/format'

export type FactorItemPayload = {
  productId?: number | null
  name: string
  qty: number
  unitPrice: number // تومان
}

export type FactorChequePayload = {
  amount: number // تومان
  due: string // شمسی مثل 1405/9/10
  note?: string | null
}

export type FactorPayload = ClientEntry & {
  type: 'TANK' | 'PACKAGE'
  date?: string
  items: FactorItemPayload[]
  cashAmount: number // تومان
  cheques: FactorChequePayload[]
  note?: string | null
  allowNegative?: boolean
}

// خطای قابل نمایش به کاربر؛ تراکنش را برمی‌گرداند
class FactorError extends Error {}

export async function createFactor(payload: FactorPayload): Promise<{ error: string } | { id: number }> {
  const user = await requireUser()
  const { items, cashAmount, cheques, note } = payload
  const allowNegative = payload.allowNegative === true && user.role === 'OWNER'

  const type = payload.type
  if (type !== 'TANK' && type !== 'PACKAGE') return { error: 'نوع فاکتور معتبر نیست' }
  const date = invoiceDate(payload.date)
  if (!date) return { error: 'تاریخ فاکتور درست نیست' }
  if (!items || items.length === 0) return { error: 'حداقل یک قلم به فاکتور اضافه کنید' }

  const cleanItems: { productId: number | null; name: string; qty: number; unitPrice: bigint; lineTotal: bigint }[] = []
  for (const i of items) {
    const qty = parseAmount(i.qty, 1e6)
    const price = parseAmount(i.unitPrice, 1e13)
    const name = normalizeFa(i.name)
    if (!name || qty === null || price === null || !Number.isInteger(price) || qty < 0.000001) {
      return { error: 'نام، تعداد و قیمت هر ردیف را بررسی کنید' }
    }
    if (i.productId != null && (!Number.isSafeInteger(i.productId) || i.productId <= 0)) return { error: 'کالا معتبر نیست' }
    if (type === 'TANK' && !i.productId) return { error: 'مخزن را از انبار انتخاب کنید' }
    const unitPrice = tomanToRial(price)
    cleanItems.push({ productId: i.productId ?? null, name, qty, unitPrice, lineTotal: lineTotalRial(qty, unitPrice) })
  }

  const parsedCheques: { amount: bigint; dueDate: Date; note: string | null }[] = []
  for (const c of cheques ?? []) {
    const amount = parseAmount(c.amount, 1e15)
    if (!amount) continue
    const due = parseJalali(c.due)
    if (!due) return { error: `تاریخ سررسید چک معتبر نیست: ${c.due}` }
    parsedCheques.push({ amount: tomanToRial(amount), dueDate: due, note: normalizeFa(c.note) || null })
  }
  const cash = parseAmount(cashAmount ?? 0, 1e15)
  if (cash === null) return { error: 'مبلغ نقدی معتبر نیست' }

  const total = cleanItems.reduce((a, i) => a + i.lineTotal, BigInt(0))

  if (total > BigInt(Number.MAX_SAFE_INTEGER)) return { error: 'جمع فاکتور بیش از حد مجاز است' }

  let sale: Sale
  try {
    sale = db.transaction((tx) => {
      const client = resolveClient(tx, payload)
      if (!client) throw new FactorError('مشتری معتبر یا فعال نیست')

      const { clientId } = client
      const sale = tx.insert(sales).values({ ...client, date, userId: user.id, type, total, note: normalizeFa(note) || null }).returning().get()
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
        tx.insert(payments).values({ clientId, saleId: sale.id, amount: tomanToRial(cash), date, method: 'CASH', note: 'نقدی فاکتور' }).run()
      }
      return sale
    })
  } catch (e) {
    if (e instanceof FactorError) return { error: e.message }
    throw e
  }

  refreshAll()
  return { id: sale.id }
}
