'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db, cheques, clients, count, eq, payments, sales } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { parseJalali, toNumber, todayJalaliStr } from '@butane/shared/format'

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

export async function createClientAction(formData: FormData) {
  await requireUser()
  const name = s(formData.get('name'))
  const phone = s(formData.get('phone'))
  if (!name || !phone) redirect('/clients/new?error=1')
  const tankModelId = n(formData.get('tankModelId')) || null
  await db.insert(clients).values({
    name,
    phone,
    phone2: s(formData.get('phone2')),
    region: s(formData.get('region')),
    address: s(formData.get('address')),
    tankModelId,
    tankCapacity: s(formData.get('tankCapacity')),
    note: s(formData.get('note')),
  })
  revalidatePath('/clients')
  redirect('/clients')
}

export async function updateClientAction(formData: FormData) {
  await requireUser()
  const id = n(formData.get('id'))
  const name = s(formData.get('name'))
  const phone = s(formData.get('phone'))
  if (!id || !name || !phone) redirect('/clients')
  const res = await db
    .update(clients)
    .set({
      name,
      phone,
      phone2: s(formData.get('phone2')),
      region: s(formData.get('region')),
      address: s(formData.get('address')),
      tankModelId: n(formData.get('tankModelId')) || null,
      tankCapacity: s(formData.get('tankCapacity')),
      note: s(formData.get('note')),
    })
    .where(eq(clients.id, id))
  mustAffect(res)
  revalidatePath(`/clients/${id}`)
  redirect(`/clients/${id}`)
}

export async function deleteClientAction(formData: FormData) {
  await requireUser()
  const id = n(formData.get('id'))
  if (!id) redirect('/clients')
  // شمارش و حذف/غیرفعال‌سازی با هم، تا رکورد مرتبط بینشان اضافه نشود
  db.transaction((tx) => {
    const linked =
      (tx.select({ n: count() }).from(sales).where(eq(sales.clientId, id)).get()?.n ?? 0) +
      (tx.select({ n: count() }).from(payments).where(eq(payments.clientId, id)).get()?.n ?? 0) +
      (tx.select({ n: count() }).from(cheques).where(eq(cheques.clientId, id)).get()?.n ?? 0)
    if (linked === 0) {
      mustAffect(tx.delete(clients).where(eq(clients.id, id)).run())
    } else {
      mustAffect(tx.update(clients).set({ active: false }).where(eq(clients.id, id)).run())
    }
  })
  revalidatePath('/clients')
  revalidatePath('/dashboard')
  redirect('/clients')
}

export async function createPaymentAction(formData: FormData) {
  await requireUser()
  const clientId = n(formData.get('clientId'))
  if (!clientId) redirect('/clients')
  const amount = n(formData.get('amount'))
  if (amount <= 0) redirect(`/clients/${clientId}?error=pay`)
  const dateStr = String(formData.get('date') || '') || todayJalaliStr()
  const date = parseJalali(dateStr)
  if (!date) redirect(`/clients/${clientId}?error=paydate`)
  await db
    .insert(payments)
    .values({ clientId, amount: BigInt(Math.round(amount)), method: 'CASH', date, note: s(formData.get('note')) })
  revalidatePath(`/clients/${clientId}`)
  redirect(`/clients/${clientId}`)
}

export async function createChequeForClientAction(formData: FormData) {
  await requireUser()
  const clientId = n(formData.get('clientId'))
  if (!clientId) redirect('/clients')
  const amount = n(formData.get('amount'))
  const dateStr = String(formData.get('due') || '')
  const due = parseJalali(dateStr)
  if (amount <= 0 || !due) redirect(`/clients/${clientId}?error=cheque`)
  await db
    .insert(cheques)
    .values({ clientId, amount: BigInt(Math.round(amount)), dueDate: due, note: s(formData.get('note')) })
  revalidatePath(`/clients/${clientId}`)
  redirect(`/clients/${clientId}`)
}
