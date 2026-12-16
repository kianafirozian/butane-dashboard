'use client'

import { useState } from 'react'
import AmountInput from '@/components/AmountInput'
import { rialToToman } from '@butane/shared/format'

type State = '' | 'ok' | 'debt' | 'credit'

function stateOf(v: string | null | undefined): State {
  if (v === null || v === undefined || v === '') return ''
  const n = BigInt(v)
  return n > BigInt(0) ? 'debt' : n < BigInt(0) ? 'credit' : 'ok'
}

// Previous account state; the amount field appears only for owes / in credit.
export default function OpeningBalanceField({ value }: { value?: string | null }) {
  const [state, setState] = useState<State>(stateOf(value))
  const start = value && stateOf(value) === state ? String(rialToToman(BigInt(value.replace('-', '')))) : ''
  return (
    <div className="cols">
      <div className="field">
        <label htmlFor="opening-state">حساب قبلی</label>
        <select id="opening-state" name="openingState" value={state} onChange={(e) => setState(e.target.value as State)}>
          <option value="">انتخاب نشده</option>
          <option value="ok">تسویه</option>
          <option value="debt">بدهکار</option>
          <option value="credit">بستانکار</option>
        </select>
      </div>
      {state === 'debt' || state === 'credit' ? (
        <div className="field">
          <label htmlFor="opening-amount">{state === 'debt' ? 'مبلغ بدهی، تومان' : 'مبلغ بستانکاری، تومان'}</label>
          <AmountInput id="opening-amount" name="openingAmount" required defaultValue={start} />
        </div>
      ) : null}
    </div>
  )
}
