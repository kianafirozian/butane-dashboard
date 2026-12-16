'use server'

import { redirect } from 'next/navigation'
import { and, cheques, db, eq, type Cheque } from '@butane/db'
import { resolveClient } from '@/lib/client-entry'
import { requireUser } from '@/lib/auth'
import { num, refreshAll, str } from '@/lib/form'
import { parseJalali, tomanToRial } from '@butane/shared/format'

export async function setChequeStatus(formData: FormData) {
  await requireUser()
  const id = num(formData.get('id'))
  const status = String(formData.get('status') || '') as Cheque['status']
  const rawBack = String(formData.get('back') || '/cheques')
  // Fixed allowlist: the cheque list, optionally filtered by one of its tabs.
  const back = /^\/cheques(\?status=(PENDING|CLEARED|BOUNCED))?$/.test(rawBack) ? rawBack : '/cheques'

  if (!id || !['CLEARED', 'BOUNCED'].includes(status)) redirect(back)

  // Only a pending cheque moves; a second tap or a stale page leaves a cleared one alone.
  db.update(cheques).set({ status }).where(and(eq(cheques.id, id), eq(cheques.status, 'PENDING'))).run()
  refreshAll()
  redirect(back)
}

export async function createChequeAction(formData: FormData) {
  await requireUser()
  const amount = num(formData.get('amount'))
  const due = parseJalali(String(formData.get('due') || ''))
  if (amount <= 0 || !due) redirect('/cheques?error=1')

  db.transaction((tx) => {
    const client = resolveClient(tx, {
      clientId: num(formData.get('clientId')),
      clientName: String(formData.get('clientName') ?? ''),
      clientAddress: String(formData.get('clientAddress') ?? ''),
    })
    if (!client) redirect('/cheques?error=1')
    tx.insert(cheques).values({
      clientId: client.clientId,
      amount: tomanToRial(amount),
      dueDate: due,
      note: str(formData.get('note')),
    }).run()
  })
  refreshAll()
  redirect('/cheques')
}
