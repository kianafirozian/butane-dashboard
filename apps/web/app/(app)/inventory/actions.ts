'use server'

import { redirect } from 'next/navigation'
import { categories, clients, db, eq, products, sql, stockMoves, tankModels } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { tomanToRial } from '@butane/shared/format'
import { mustAffect, num, refreshAll, str } from '@/lib/form'

export async function createTankModelAction(formData: FormData) {
  await requireUser()
  const name = str(formData.get('name'))
  if (!name) redirect('/inventory?error=name')
  await db.insert(tankModels).values({
    name,
    brand: str(formData.get('brand')),
    usage: str(formData.get('usage')),
    capacity: str(formData.get('capacity')),
    note: str(formData.get('note')),
  })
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

export async function createCategoryAction(formData: FormData) {
  await requireUser()
  const name = str(formData.get('name'))
  if (!name) redirect('/inventory?error=cat')
  try {
    await db.insert(categories).values({ name, isSystem: false })
  } catch {
    redirect('/inventory?error=cat')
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

export async function createProductAction(formData: FormData) {
  await requireUser()
  const name = str(formData.get('name'))
  const categoryId = num(formData.get('categoryId'))
  if (!name || !categoryId) redirect('/inventory?error=name')
  const purchasePrice = num(formData.get('purchasePrice'))
  await db.insert(products).values({
    name,
    categoryId,
    tankModelId: num(formData.get('tankModelId')) || null,
    salePrice: tomanToRial(num(formData.get('salePrice'))),
    purchasePrice: purchasePrice ? tomanToRial(purchasePrice) : null,
    stock: Math.round(num(formData.get('stock'))),
    lowStock: Math.round(num(formData.get('lowStock'))) || 3,
    isService: formData.get('isService') === 'on',
  })
  refreshAll()
  redirect('/inventory')
}

export async function createStockMoveAction(formData: FormData) {
  await requireUser()
  const productId = num(formData.get('productId'))
  const qty = Math.round(num(formData.get('qty')))
  if (!productId || qty <= 0) redirect('/inventory?error=qty')
  const note = str(formData.get('note'))
  db.transaction((tx) => {
    mustAffect(tx.update(products).set({ stock: sql`${products.stock} + ${qty}` }).where(eq(products.id, productId)).run())
    tx.insert(stockMoves).values({ productId, qty, note }).run()
  })
  refreshAll()
  redirect('/inventory')
}
