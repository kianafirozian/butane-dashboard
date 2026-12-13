import { revalidatePath } from 'next/cache'
import { normalizeFa, toNumber } from '@butane/shared/format'

// Persian/Arabic/ASCII digits and separators; anything else is 0 and fails "> 0" checks.
export const num = (v: FormDataEntryValue | null) => toNumber(v)

// Trimmed text with Arabic yeh/kaf made Persian, or null when empty.
export function str(v: FormDataEntryValue | null) {
  const s = normalizeFa(v)
  return s.length ? s : null
}

// Prisma's update/delete threw on a missing row; keep that.
export function mustAffect(r: { changes: number }) {
  if (r.changes === 0) throw new Error('Record to update or delete not found')
}

// Every page reads balances or counts, so a write refreshes them all (and the client router cache).
export function refreshAll() {
  revalidatePath('/', 'layout')
}
