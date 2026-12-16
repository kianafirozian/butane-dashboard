'use client'

import { useState } from 'react'
import { enDigits, faNum, numberToWords } from '@butane/shared/format'

const MAX_DIGITS = 15

export function cleanDigits(raw: string) {
  return enDigits(raw).replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS)
}

// Toman field state: plain digits inside, grouped Persian digits for display, words for the label below.
export function useMoneyInput({
  value,
  defaultValue = '',
  onValueChange,
}: {
  value?: string
  defaultValue?: string
  onValueChange?: (digits: string) => void
}) {
  const [inner, setInner] = useState(cleanDigits(defaultValue))
  const digits = value !== undefined ? cleanDigits(value) : inner
  const amount = digits ? BigInt(digits) : null

  return {
    digits,
    amount,
    display: amount === null ? '' : faNum(amount),
    words: amount === null ? '' : `${numberToWords(amount)} تومان`,
    onChange: (raw: string) => {
      const next = cleanDigits(raw)
      setInner(next)
      onValueChange?.(next)
    },
  }
}
