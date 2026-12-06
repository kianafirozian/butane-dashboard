'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { categories, clients, db, eq, products, sql, stockMoves, tankModels } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { toNumber } from '@butane/shared/format'

// Accepts Persian/Arabic/ASCII digits and separators; anything else is 0 and fails validation.
const n = (v: FormDataEntryValue | null) => toNumber(v)
function s(v: FormDataEntryValue | null) {
  const str = String(v ?? '').trim()
  return str.length ? str : null
}
// Prisma's update/delete threw on a missing row; keep that.
function mustAffect(r: { changes: number }) {
  if (r.changes === 0) throw new Error('Record to update or delete not found')
}

export async function createTankModelAction(formData: FormData) {
  await requireUser()
  const name = s(formData.get('name'))
  if (!name) redirect('/inventory?error=name')
  await db.insert(tankModels).values({
    name,
    brand: s(formData.get('brand')),
    usage: s(formData.get('usage')),
    capacity: s(formData.get('capacity')),
    note: s(formData.get('note')),
  })
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function deleteTankModelAction(formData: FormData) {
  await requireUser()
  const id = n(formData.get('id'))
  if (!id) redirect('/inventory')
  const [usedByClients, usedByProducts] = await Promise.all([
    db.$count(clients, eq(clients.tankModelId, id)),
    db.$count(products, eq(products.tankModelId, id)),
  ])
  if (usedByClients > 0 || usedByProducts > 0) redirect('/inventory?error=modelused')
  mustAffect(await db.delete(tankModels).where(eq(tankModels.id, id)))
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function createCategoryAction(formData: FormData) {
  await requireUser()
  const name = s(formData.get('name'))
  if (!name) redirect('/inventory?error=cat')
  try {
    await db.insert(categories).values({ name, isSystem: false })
  } catch {
    redirect('/inventory?error=cat')
  }
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function deleteCategoryAction(formData: FormData) {
  await requireUser()
  const id = n(formData.get('id'))
  if (!id) redirect('/inventory')
  const used = await db.$count(products, eq(products.categoryId, id))
  if (used > 0) redirect('/inventory?error=catused')
  mustAffect(await db.delete(categories).where(eq(categories.id, id)))
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function createProductAction(formData: FormData) {
  await requireUser()
  const name = s(formData.get('name'))
  const categoryId = n(formData.get('categoryId'))
  if (!name || !categoryId) redirect('/inventory?error=name')
  const purchasePrice = n(formData.get('purchasePrice'))
  await db.insert(products).values({
    name,
    categoryId,
    tankModelId: n(formData.get('tankModelId')) || null,
    salePrice: BigInt(Math.round(n(formData.get('salePrice')))),
    purchasePrice: purchasePrice ? BigInt(Math.round(purchasePrice)) : null,
    stock: Math.round(n(formData.get('stock'))),
    lowStock: Math.round(n(formData.get('lowStock'))) || 3,
    isService: formData.get('isService') === 'on',
  })
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function createStockMoveAction(formData: FormData) {
  await requireUser()
  const productId = n(formData.get('productId'))
  const qty = Math.round(n(formData.get('qty')))
  if (!productId || qty <= 0) redirect('/inventory')
  const note = s(formData.get('note'))
  db.transaction((tx) => {
    mustAffect(tx.update(products).set({ stock: sql`${products.stock} + ${qty}` }).where(eq(products.id, productId)).run())
    tx.insert(stockMoves).values({ productId, qty, note }).run()
  })
  revalidatePath('/inventory')
  redirect('/inventory')
}
