'use client'

import { faNum, rialToToman } from '@butane/shared/format'
import { useMoneyInput } from '@/lib/useMoneyInput'

// Toman field: groups digits as you type and spells the amount under it.
export default function AmountInput({
  name,
  id,
  required,
  autoFocus,
  balance,
  defaultValue = '',
  value,
  onValueChange,
  placeholder,
  title,
  className = 'input ltr amount-input',
  compact,
}: {
  name?: string
  id?: string
  required?: boolean
  autoFocus?: boolean
  // Current debt in rial as a decimal string; when given, the balance after this payment is shown.
  balance?: string
  // Starting amount in toman as plain digits, for edit forms.
  defaultValue?: string
  // Controlled mode: plain toman digits.
  value?: string
  onValueChange?: (digits: string) => void
  placeholder?: string
  title?: string
  className?: string
  compact?: boolean
}) {
  const money = useMoneyInput({ value, defaultValue, onValueChange })
  const debt = balance !== undefined ? rialToToman(BigInt(balance)) : null
  const after = money.amount !== null && debt !== null ? debt - money.amount : null
  const zero = BigInt(0)

  return (
    <>
      <input
        className={className}
        id={id}
        name={name}
        title={title}
        placeholder={placeholder}
        inputMode="numeric"
        autoComplete="off"
        required={required}
        autoFocus={autoFocus}
        value={money.display}
        onChange={(e) => money.onChange(e.target.value)}
      />
      {money.amount !== null ? (
        <div className={'words' + (compact ? ' compact' : '')} aria-live="polite">
          {money.words}
          {after !== null ? (
            <span className="small">
              مانده بعد از ثبت: {after > zero ? faNum(after) : after < zero ? `بستانکار ${faNum(-after)}` : 'تسویه'}
            </span>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
