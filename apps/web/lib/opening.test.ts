import { expect, test } from 'vitest'
import { parseOpening } from './opening'

// Amounts are typed in toman and stored in rial.
test('previous balance: empty, settled, owes, in credit, and bad input', () => {
  expect(parseOpening('', '500')).toBeNull()
  expect(parseOpening(null, null)).toBeNull()
  expect(parseOpening('ok', '')).toBe(BigInt(0))
  expect(parseOpening('debt', '۱۵۰٬۰۰۰٬۰۰۰')).toBe(BigInt(1_500_000_000))
  expect(parseOpening('credit', '2,000')).toBe(BigInt(-20_000))
  expect(parseOpening('debt', '')).toBe('bad')
  expect(parseOpening('credit', '0')).toBe('bad')
  expect(parseOpening('other', '10')).toBe('bad')
})
