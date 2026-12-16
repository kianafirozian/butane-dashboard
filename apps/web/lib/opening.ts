import { toNumber, tomanToRial } from '@butane/shared/format'

// '' leaves it unset (NULL). Owes / in credit need an amount above zero; 'bad' means reject.
export function parseOpening(stateRaw: FormDataEntryValue | null, amountRaw: FormDataEntryValue | null): bigint | null | 'bad' {
  const state = String(stateRaw || '')
  if (state === '') return null
  if (state === 'ok') return BigInt(0)
  const amount = toNumber(amountRaw)
  if (!(amount > 0) || !Number.isFinite(amount) || (state !== 'debt' && state !== 'credit')) return 'bad'
  const rial = tomanToRial(amount)
  return state === 'debt' ? rial : -rial
}
