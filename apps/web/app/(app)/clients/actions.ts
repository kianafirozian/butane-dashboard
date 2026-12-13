'use server'

import { redirect } from 'next/navigation'
import { db, cheques, clients, count, eq, payments, sales } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { mustAffect, num, refreshAll, str } from '@/lib/form'
import { undoPayment } from '@/lib/payment-undo'
import { normalizePhone, parseJalali, todayJalaliStr } from '@butane/shared/format'

// Phones are stored as ASCII digits so search and tel: links work whatever keyboard typed them.
function clientFields(formData: FormData) {
  return {
    name: str(formData.get('name')),
    phone: normalizePhone(formData.get('phone')) || null,
    phone2: normalizePhone(formData.get('phone2')) || null,
    region: str(formData.get('region')),
    address: str(formData.get('address')),
    tankModelId: num(formData.get('tankModelId')) || null,
    tankCapacity: str(formData.get('tankCapacity')),
    note: str(formData.get('note')),
  }
}

export async function createClientAction(formData: FormData) {
  await requireUser()
  const { name, phone, ...rest } = clientFields(formData)
  if (!name || !phone) redirect('/clients/new?error=1')
  const created = db.insert(clients).values({ name, phone, ...rest }).returning({ id: clients.id }).get()
  refreshAll()
  redirect(`/clients/${created.id}`)
}

export async function updateClientAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  const { name, phone, ...rest } = clientFields(formData)
  if (!id || !name || !phone) redirect('/clients')
  mustAffect(db.update(clients).set({ name, phone, ...rest }).where(eq(clients.id, id)).run())
  refreshAll()
  redirect(`/clients/${id}`)
}

export async function deleteClientAction(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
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
  refreshAll()
  redirect('/clients')
}

export async function createPaymentAction(formData: FormData) {
  const user = await requireUser()
  const clientId = num(formData.get('clientId'))
  if (!clientId) redirect('/clients')
  const amount = num(formData.get('amount'))
  if (amount <= 0) redirect(`/clients/${clientId}?do=pay&error=pay`)
  const date = parseJalali(String(formData.get('date') || '') || todayJalaliStr())
  if (!date) redirect(`/clients/${clientId}?do=pay&error=paydate`)
  const rial = BigInt(Math.round(amount))
  const p = db.insert(payments).values({ clientId, userId: user.id, amount: rial, method: 'CASH', date, note: str(formData.get('note')) }).returning({ id: payments.id }).get()
  refreshAll()
  redirect(`/clients/${clientId}?ok=pay&amt=${rial}&pid=${p.id}`)
}

export async function createChequeForClientAction(formData: FormData) {
  await requireUser()
  const clientId = num(formData.get('clientId'))
  if (!clientId) redirect('/clients')
  const amount = num(formData.get('amount'))
  const due = parseJalali(String(formData.get('due') || ''))
  if (amount <= 0 || !due) redirect(`/clients/${clientId}?do=cheque&error=cheque`)
  const rial = BigInt(Math.round(amount))
  db.insert(cheques).values({ clientId, amount: rial, dueDate: due, note: str(formData.get('note')) }).run()
  refreshAll()
  redirect(`/clients/${clientId}?ok=cheque&amt=${rial}`)
}

export async function undoPaymentAction(formData: FormData) {
  const user = await requireUser()
  const clientId = num(formData.get('clientId'))
  const id = num(formData.get('id'))
  if (!clientId) redirect('/clients')
  const undone = id ? undoPayment(id, user) : null
  if (!undone) redirect(`/clients/${clientId}?error=undo`)
  refreshAll()
  redirect(`/clients/${undone.clientId}?ok=undo&amt=${undone.amount}`)
}
