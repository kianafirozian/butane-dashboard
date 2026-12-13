import { expect, test } from 'vitest'
import { parseOpening } from './opening'

test('previous balance: empty, settled, owes, in credit, and bad input', () => {
  expect(parseOpening('', '500')).toBeNull()
  expect(parseOpening(null, null)).toBeNull()
  expect(parseOpening('ok', '')).toBe(BigInt(0))
  expect(parseOpening('debt', '۱۵۰٬۰۰۰٬۰۰۰')).toBe(BigInt(150_000_000))
  expect(parseOpening('credit', '2,000')).toBe(BigInt(-2000))
  expect(parseOpening('debt', '')).toBe('bad')
  expect(parseOpening('credit', '0')).toBe('bad')
  expect(parseOpening('other', '10')).toBe('bad')
})
