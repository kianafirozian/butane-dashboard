'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { parseJalali, todayJalaliStr } from '@butane/shared/format'

function n(v: FormDataEntryValue | null) {
  return Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0
}
function s(v: FormDataEntryValue | null) {
  const str = String(v ?? '').trim()
  return str.length ? str : null
}

export async function createClientAction(formData: FormData) {
  await requireUser()
  const name = s(formData.get('name'))
  const phone = s(formData.get('phone'))
  if (!name || !phone) redirect('/clients/new?error=1')
  const tankModelId = n(formData.get('tankModelId')) || null
  await prisma.client.create({
    data: {
      name,
      phone,
      phone2: s(formData.get('phone2')),
      region: s(formData.get('region')),
      address: s(formData.get('address')),
      tankModelId,
      tankCapacity: s(formData.get('tankCapacity')),
      note: s(formData.get('note')),
    },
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
  await prisma.client.update({
    where: { id },
    data: {
      name,
      phone,
      phone2: s(formData.get('phone2')),
      region: s(formData.get('region')),
      address: s(formData.get('address')),
      tankModelId: n(formData.get('tankModelId')) || null,
      tankCapacity: s(formData.get('tankCapacity')),
      note: s(formData.get('note')),
    },
  })
  revalidatePath(`/clients/${id}`)
  redirect(`/clients/${id}`)
}

export async function deleteClientAction(formData: FormData) {
  await requireUser()
  const id = n(formData.get('id'))
  if (!id) redirect('/clients')
  const [sales, payments, cheques] = await Promise.all([
    prisma.sale.count({ where: { clientId: id } }),
    prisma.payment.count({ where: { clientId: id } }),
    prisma.cheque.count({ where: { clientId: id } }),
  ])
  if (sales + payments + cheques === 0) {
    await prisma.client.delete({ where: { id } })
  } else {
    await prisma.client.update({ where: { id }, data: { active: false } })
  }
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
  const date = parseJalali(dateStr) || new Date()
  await prisma.payment.create({
    data: { clientId, amount: BigInt(Math.round(amount)), method: 'CASH', date, note: s(formData.get('note')) },
  })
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
  await prisma.cheque.create({
    data: { clientId, amount: BigInt(Math.round(amount)), dueDate: due, note: s(formData.get('note')) },
  })
  revalidatePath(`/clients/${clientId}`)
  redirect(`/clients/${clientId}`)
}
