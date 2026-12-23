'use server'

import { redirect } from 'next/navigation'
import { and, categories, clients, db, eq, products, sql, stockMoves, tankModels, type Tx } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { enDigits, parseAmount, tomanToRial } from '@butane/shared/format'
import { mustAffect, num, refreshAll, str } from '@/lib/form'
import { isTankCategory } from '@/lib/inventory-filter'
import { resolveRegisteredAt } from '@/lib/inventory-time'

function findOrCreate2026Model(tx: Tx) {
  const existing = tx.select().from(tankModels).all().find((model) => enDigits(model.name).trim() === '2026')
  if (existing) return existing.id
  return tx.insert(tankModels).values({ name: '۲۰۲۶' }).returning({ id: tankModels.id }).get().id
}

export async function saveTankModelAction(formData: FormData) {
  await requireUser()
  const name = str(formData.get('name'))
  const id = num(formData.get('id'))
  if (!name) redirect(`/inventory?model=${id || 'new'}&error=missing`)
  const fields = {
    name,
    brand: str(formData.get('brand')),
    usage: str(formData.get('usage')),
    capacity: str(formData.get('capacity')),
    note: str(formData.get('note')),
  }
  if (id) db.update(tankModels).set(fields).where(eq(tankModels.id, id)).run()
  else db.insert(tankModels).values(fields).run()
  refreshAll()
  redirect('/inventory')
}

export async function deleteTankModelAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  if (!id) redirect('/inventory')
  const [usedByClients, usedByProducts] = await Promise.all([
    db.$count(clients, eq(clients.tankModelId, id)),
    db.$count(products, eq(products.tankModelId, id)),
  ])
  if (usedByClients > 0 || usedByProducts > 0) redirect('/inventory?error=modelused')
  mustAffect(await db.delete(tankModels).where(eq(tankModels.id, id)))
  refreshAll()
  redirect('/inventory')
}

export async function saveCategoryAction(formData: FormData) {
  await requireUser()
  const name = str(formData.get('name'))
  const id = num(formData.get('id'))
  if (!name) redirect(`/inventory?category=${id || 'new'}&error=missing`)
  try {
    if (id) db.update(categories).set({ name }).where(eq(categories.id, id)).run()
    else db.insert(categories).values({ name, isSystem: false }).run()
  } catch {
    redirect(`/inventory?category=${id || 'new'}&error=cat`)
  }
  refreshAll()
  redirect('/inventory')
}

export async function deleteCategoryAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  if (!id) redirect('/inventory')
  const used = await db.$count(products, eq(products.categoryId, id))
  if (used > 0) redirect('/inventory?error=catused')
  mustAffect(await db.delete(categories).where(eq(categories.id, id)))
  refreshAll()
  redirect('/inventory')
}

export async function saveProductAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  const name = str(formData.get('name'))
  const categoryId = num(formData.get('categoryId'))
  const tankModelValue = formData.get('tankModelId')
  const wantsNew2026Model = typeof tankModelValue === 'string' && tankModelValue.trim() === 'new-2026'
  const submittedTankModelId = wantsNew2026Model ? null : num(tankModelValue) || null
  const hasTankModelField = formData.has('tankModelId')
  const salePrice = parseAmount(formData.get('salePrice') || 0, 1e13)
  const purchasePrice = parseAmount(formData.get('purchasePrice') || 0, 1e13)
  const stock = Number(enDigits(String(formData.get('stock'))))
  const lowStock = parseAmount(formData.get('lowStock'))
  if (!name || !categoryId || salePrice === null || purchasePrice === null) redirect(`/inventory?product=${id || 'new'}&error=name`)
  if (!Number.isSafeInteger(stock) || lowStock === null || !Number.isInteger(lowStock)) redirect(`/inventory?product=${id || 'new'}&error=qty`)
  db.transaction((tx) => {
    const category = tx.select().from(categories).where(eq(categories.id, categoryId)).get()
    if (!category) redirect('/inventory?error=stale')
    const current = id ? tx.select().from(products).where(eq(products.id, id)).get() : undefined
    if (id && !current?.active) redirect('/inventory?error=stale')
    const sameCategory = current?.categoryId === categoryId
    const createdAt = resolveRegisteredAt(formData.get('registeredDate'), formData.get('registeredTime'), current?.createdAt)
    if (!createdAt) redirect(`/inventory?product=${id || 'new'}&error=datetime`)
    let tankModelId: number | null = null
    if (isTankCategory(category.name)) {
      if (!hasTankModelField) tankModelId = sameCategory ? current?.tankModelId ?? null : null
      else if (wantsNew2026Model) tankModelId = findOrCreate2026Model(tx)
      else tankModelId = submittedTankModelId
    } else if (sameCategory) {
      tankModelId = current?.tankModelId ?? null
    }
    if (tankModelId && !tx.select().from(tankModels).where(eq(tankModels.id, tankModelId)).get()) {
      redirect('/inventory?error=stale')
    }
    const fields = {
      name, categoryId, tankModelId, stock, lowStock,
      salePrice: tomanToRial(salePrice),
      purchasePrice: purchasePrice ? tomanToRial(purchasePrice) : null,
      isService: formData.get('isService') === 'on',
      createdAt,
    }
    if (!current) {
      tx.insert(products).values(fields).run()
      return
    }
    if (current.stock !== Number(formData.get('originalStock'))) redirect('/inventory?error=stale')
    tx.update(products).set(fields).where(eq(products.id, id)).run()
    const qty = stock - current.stock
    if (qty) tx.insert(stockMoves).values({ productId: id, qty, note: 'اصلاح موجودی' }).run()
  })
  refreshAll()
  redirect('/inventory')
}

export async function deleteProductAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  if (id) db.update(products).set({ active: false }).where(eq(products.id, id)).run()
  refreshAll()
  redirect('/inventory')
}

export async function createStockMoveAction(formData: FormData) {
  await requireUser()
  const productId = num(formData.get('productId'))
  const qty = Math.round(num(formData.get('qty')))
  if (!productId || qty <= 0) redirect('/inventory?receipt=1&error=qty')
  const note = str(formData.get('note'))
  db.transaction((tx) => {
    const updated = tx.update(products).set({ stock: sql`${products.stock} + ${qty}` }).where(and(eq(products.id, productId), eq(products.active, true), eq(products.isService, false))).run()
    if (!updated.changes) redirect('/inventory?error=stale')
    tx.insert(stockMoves).values({ productId, qty, note }).run()
  })
  refreshAll()
  redirect('/inventory')
}
