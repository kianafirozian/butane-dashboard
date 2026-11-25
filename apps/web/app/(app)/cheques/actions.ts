'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { parseJalali } from '@butane/shared/format'

function n(v: FormDataEntryValue | null) {
  return Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0
}
function s(v: FormDataEntryValue | null) {
  const str = String(v ?? '').trim()
  return str.length ? str : null
}

export async function setChequeStatus(formData: FormData) {
  await requireUser()
  const id = n(formData.get('id'))
  const status = String(formData.get('status') || '')
  const rawBack = String(formData.get('back') || '/cheques')
  const back = rawBack.startsWith('/') ? rawBack : '/cheques'

  if (!id || !['CLEARED', 'BOUNCED'].includes(status)) redirect(back)

  await prisma.cheque.update({ where: { id }, data: { status } })
  revalidatePath('/cheques')
  revalidatePath('/dashboard')
  redirect(back)
}

export async function createChequeAction(formData: FormData) {
  await requireUser()
  const clientId = n(formData.get('clientId'))
  const amount = n(formData.get('amount'))
  const due = parseJalali(String(formData.get('due') || ''))
  if (!clientId || amount <= 0 || !due) redirect('/cheques?error=1')

  await prisma.cheque.create({
    data: {
      clientId,
      amount: BigInt(Math.round(amount)),
      dueDate: due,
      note: s(formData.get('note')),
    },
  })
  revalidatePath('/cheques')
  revalidatePath('/dashboard')
  redirect('/cheques')
}
