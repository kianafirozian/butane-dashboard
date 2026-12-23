'use server'

import { db, eq, products, saleItems, sales, sql, stockMoves, type Sale } from '@butane/db'
import { invoiceDate, resolveClient, type ClientEntry } from '../../../lib/client-entry'
import { requireUser } from '@/lib/auth'
import { refreshAll } from '@/lib/form'
import { lineTotalRial, normalizeFa, parseAmount, tomanToRial } from '@butane/shared/format'
import { findTankExtra, isWholeUnit } from '../../../lib/tank-receipt'

export type FactorItemPayload = {
  productId?: number | null
  name: string
  qty: number
  unitPrice: number // تومان
}

export type FactorPayload = ClientEntry & {
  type: 'TANK' | 'PACKAGE'
  date?: string
  items: FactorItemPayload[]
  allowNegative?: boolean
}

// خطای قابل نمایش به کاربر؛ تراکنش را برمی‌گرداند
class FactorError extends Error {}

export async function createFactor(payload: FactorPayload): Promise<{ error: string } | { id: number }> {
  const user = await requireUser()
  const { items } = payload
  const allowNegative = payload.allowNegative === true && user.role === 'OWNER'

  const type = payload.type
  if (type !== 'TANK' && type !== 'PACKAGE') return { error: 'نوع فاکتور معتبر نیست' }
  const date = invoiceDate(payload.date)
  if (!date) return { error: 'تاریخ فاکتور درست نیست' }
  if (!items || items.length === 0) return { error: 'حداقل یک قلم به فاکتور اضافه کنید' }

  const cleanItems: { productId: number | null; name: string; qty: number; unitPrice: bigint; lineTotal: bigint }[] = []
  const manualExtras = new Set<string>()
  for (const i of items) {
    const qty = parseAmount(i.qty, 1e6)
    const price = parseAmount(i.unitPrice, 1e13)
    const name = normalizeFa(i.name)
    if (!name || qty === null || price === null || !Number.isInteger(price) || qty < 0.000001) {
      return { error: 'نام، تعداد و قیمت هر ردیف را بررسی کنید' }
    }
    if (i.productId != null && (!Number.isSafeInteger(i.productId) || i.productId <= 0)) return { error: 'کالا معتبر نیست' }
    let productId = i.productId ?? null
    let storedName = name
    if (type === 'TANK' && productId == null) {
      const extra = findTankExtra(name)
      if (!extra) return { error: 'قلم فاکتور در فهرست تجهیزات مخزن نیست' }
      if (isWholeUnit(extra.unit) && !Number.isInteger(qty)) {
        return { error: `تعداد «${extra.name}» باید عدد صحیح باشد` }
      }
      if (manualExtras.has(extra.name)) return { error: `قلم «${extra.name}» تکراری است` }
      manualExtras.add(extra.name)
      storedName = extra.name
      productId = null
    }
    const unitPrice = tomanToRial(price)
    cleanItems.push({ productId, name: storedName, qty, unitPrice, lineTotal: lineTotalRial(qty, unitPrice) })
  }
  if (type === 'TANK' && !cleanItems.some((i) => i.productId != null)) {
    return { error: 'مخزن را از انبار انتخاب کنید' }
  }

  const total = cleanItems.reduce((a, i) => a + i.lineTotal, BigInt(0))

  if (total > BigInt(Number.MAX_SAFE_INTEGER)) return { error: 'جمع فاکتور بیش از حد مجاز است' }

  let sale: Sale
  try {
    sale = db.transaction((tx) => {
      const client = resolveClient(tx, payload)
      if (!client) throw new FactorError('مشتری معتبر یا فعال نیست')

      const sale = tx.insert(sales).values({ ...client, date, userId: user.id, type, total }).returning().get()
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
      return sale
    })
  } catch (e) {
    if (e instanceof FactorError) return { error: e.message }
    throw e
  }

  refreshAll()
  return { id: sale.id }
}
