'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { cheques, db, eq, type Cheque } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { parseJalali, toNumber } from '@butane/shared/format'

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

export async function setChequeStatus(formData: FormData) {
  await requireUser()
  const id = n(formData.get('id'))
  const status = String(formData.get('status') || '') as Cheque['status']
  const rawBack = String(formData.get('back') || '/cheques')
  // Fixed allowlist: the cheque list, optionally filtered by one of its tabs.
  const back = /^\/cheques(\?status=(PENDING|CLEARED|BOUNCED))?$/.test(rawBack) ? rawBack : '/cheques'

  if (!id || !['CLEARED', 'BOUNCED'].includes(status)) redirect(back)

  mustAffect(await db.update(cheques).set({ status }).where(eq(cheques.id, id)))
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

  await db.insert(cheques).values({
    clientId,
    amount: BigInt(Math.round(amount)),
    dueDate: due,
    note: s(formData.get('note')),
  })
  revalidatePath('/cheques')
  revalidatePath('/dashboard')
  redirect('/cheques')
}
