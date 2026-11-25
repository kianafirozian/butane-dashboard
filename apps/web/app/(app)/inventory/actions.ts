'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'

function n(v: FormDataEntryValue | null) {
  return Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0
}
function s(v: FormDataEntryValue | null) {
  const str = String(v ?? '').trim()
  return str.length ? str : null
}

export async function createTankModelAction(formData: FormData) {
  await requireUser()
  const name = s(formData.get('name'))
  if (!name) redirect('/inventory?error=name')
  await prisma.tankModel.create({
    data: {
      name,
      brand: s(formData.get('brand')),
      usage: s(formData.get('usage')),
      capacity: s(formData.get('capacity')),
      note: s(formData.get('note')),
    },
  })
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function deleteTankModelAction(formData: FormData) {
  await requireUser()
  const id = n(formData.get('id'))
  if (!id) redirect('/inventory')
  const [usedByClients, usedByProducts] = await Promise.all([
    prisma.client.count({ where: { tankModelId: id } }),
    prisma.product.count({ where: { tankModelId: id } }),
  ])
  if (usedByClients > 0 || usedByProducts > 0) redirect('/inventory?error=modelused')
  await prisma.tankModel.delete({ where: { id } })
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function createCategoryAction(formData: FormData) {
  await requireUser()
  const name = s(formData.get('name'))
  if (!name) redirect('/inventory?error=cat')
  try {
    await prisma.category.create({ data: { name, isSystem: false } })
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
  const used = await prisma.product.count({ where: { categoryId: id } })
  if (used > 0) redirect('/inventory?error=catused')
  await prisma.category.delete({ where: { id } })
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function createProductAction(formData: FormData) {
  await requireUser()
  const name = s(formData.get('name'))
  const categoryId = n(formData.get('categoryId'))
  if (!name || !categoryId) redirect('/inventory?error=name')
  const purchasePrice = n(formData.get('purchasePrice'))
  await prisma.product.create({
    data: {
      name,
      categoryId,
      tankModelId: n(formData.get('tankModelId')) || null,
      salePrice: BigInt(Math.round(n(formData.get('salePrice')))),
      purchasePrice: purchasePrice ? BigInt(Math.round(purchasePrice)) : null,
      stock: Math.round(n(formData.get('stock'))),
      lowStock: Math.round(n(formData.get('lowStock'))) || 3,
      isService: formData.get('isService') === 'on',
    },
  })
  revalidatePath('/inventory')
  redirect('/inventory')
}

export async function createStockMoveAction(formData: FormData) {
  await requireUser()
  const productId = n(formData.get('productId'))
  const qty = Math.round(n(formData.get('qty')))
  if (!productId || qty <= 0) redirect('/inventory')
  await prisma.product.update({ where: { id: productId }, data: { stock: { increment: qty } } })
  await prisma.stockMove.create({ data: { productId, qty, note: s(formData.get('note')) } })
  revalidatePath('/inventory')
  redirect('/inventory')
}
