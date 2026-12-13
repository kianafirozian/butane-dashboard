'use client'

import { useState } from 'react'
import { enDigits, faNum, numberToWords } from '@butane/shared/format'

const MAX_DIGITS = 16

// Rial field that groups digits as you type and reads the amount back in words,
// so an extra zero (ten times the money) is caught before saving.
export default function AmountInput({
  name,
  id,
  required,
  autoFocus,
  balance,
  defaultValue = '',
}: {
  name: string
  id?: string
  required?: boolean
  autoFocus?: boolean
  // Current debt as a decimal string; when given, the balance after this payment is shown.
  balance?: string
  // Starting amount as plain digits, for edit forms.
  defaultValue?: string
}) {
  const [digits, setDigits] = useState(defaultValue)
  const value = digits ? BigInt(digits) : null
  const after = value !== null && balance !== undefined ? BigInt(balance) - value : null

  return (
    <>
      <input
        className="input ltr amount-input"
        id={id}
        name={name}
        inputMode="numeric"
        autoComplete="off"
        required={required}
        autoFocus={autoFocus}
        value={value === null ? '' : faNum(value)}
        onChange={(e) => setDigits(enDigits(e.target.value).replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS))}
      />
      {value !== null ? (
        <div className="words" aria-live="polite">
          {numberToWords(value)} ریال
          <span className="small">
            برابر {faNum((value + BigInt(5)) / BigInt(10))} تومان
            {after !== null ? `، مانده بعد از ثبت: ${after > BigInt(0) ? faNum(after) : after < BigInt(0) ? `بستانکار ${faNum(-after)}` : 'تسویه'}` : ''}
          </span>
        </div>
      ) : null}
    </>
  )
}
