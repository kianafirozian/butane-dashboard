import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  daysUntil,
  enDigits,
  faDigits,
  faNum,
  fmtJFa,
  gasStatusInfo,
  gasStatusLabels,
  parseAmount,
  parseJalali,
  todayJalaliStr,
  toNumber,
} from './format'
import { jalaliToDate } from './jalali'

describe('enDigits', () => {
  it('converts Persian digits', () => {
    expect(enDigits('۰۱۲۳۴۵۶۷۸۹')).toBe('0123456789')
  })

  it('converts Arabic-Indic digits', () => {
    expect(enDigits('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789')
  })

  it('converts the Arabic decimal separator', () => {
    expect(enDigits('۱٫۵')).toBe('1.5')
  })

  it('handles mixed runs and leaves other characters alone', () => {
    expect(enDigits('a۱b٢c')).toBe('a1b2c')
    expect(enDigits('abc/ -')).toBe('abc/ -')
  })
})

describe('faDigits', () => {
  it('converts ASCII digits to Persian', () => {
    expect(faDigits('0123456789')).toBe('۰۱۲۳۴۵۶۷۸۹')
  })

  it('leaves non-digits unchanged', () => {
    expect(faDigits('1405/09/10')).toBe('۱۴۰۵/۰۹/۱۰')
    expect(faDigits('abc')).toBe('abc')
  })
})

describe('faNum', () => {
  it('formats numbers with Persian digits and grouping', () => {
    expect(faNum(0)).toBe('۰')
    expect(faNum(1234567)).toBe('۱٬۲۳۴٬۵۶۷')
  })

  it('formats decimals', () => {
    expect(faNum(1.5)).toBe('۱٫۵')
  })
})

describe('parseAmount', () => {
  it('parses ASCII digits', () => {
    expect(parseAmount('123')).toBe(123)
    expect(parseAmount('0')).toBe(0)
  })

  it('parses Persian and Arabic-Indic digits', () => {
    expect(parseAmount('۱۲۳')).toBe(123)
    expect(parseAmount('٤٥٦')).toBe(456)
  })

  it('parses mixed digit sets', () => {
    expect(parseAmount('1۲3')).toBe(123)
    expect(parseAmount('٤5٦')).toBe(456)
  })

  it('ignores grouping separators, spaces and underscores', () => {
    expect(parseAmount('1,000')).toBe(1000)
    expect(parseAmount('1٬000')).toBe(1000)
    expect(parseAmount('1 000')).toBe(1000)
    expect(parseAmount('1_000')).toBe(1000)
  })

  it('parses decimals including the Arabic decimal sign', () => {
    expect(parseAmount('12.5')).toBe(12.5)
    expect(parseAmount('۱۲٫۵')).toBe(12.5)
  })

  it('strips a trailing rial or toman unit', () => {
    expect(parseAmount('1000 ریال')).toBe(1000)
    expect(parseAmount('۱۰۰۰ تومان')).toBe(1000)
  })

  it('accepts plain numbers', () => {
    expect(parseAmount(123)).toBe(123)
  })

  it('treats null, undefined and empty input as invalid', () => {
    expect(parseAmount(null)).toBeNull()
    expect(parseAmount(undefined)).toBeNull()
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('   ')).toBeNull()
  })

  it('rejects letters, negatives, exponents and Infinity', () => {
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('12a')).toBeNull()
    expect(parseAmount('-5')).toBeNull()
    expect(parseAmount('1e400')).toBeNull()
    expect(parseAmount('Infinity')).toBeNull()
  })

  it('rejects numbers over the default max', () => {
    expect(parseAmount('1000000000000000')).toBe(1e15)
    expect(parseAmount('1000000000000001')).toBeNull()
  })

  it('honours a custom max', () => {
    expect(parseAmount('100', 100)).toBe(100)
    expect(parseAmount('101', 100)).toBeNull()
  })
})

describe('toNumber', () => {
  it('returns the parsed number when valid', () => {
    expect(toNumber('42')).toBe(42)
    expect(toNumber('1.5')).toBe(1.5)
    expect(toNumber('۱۲')).toBe(12)
  })

  it('returns 0 for invalid input', () => {
    expect(toNumber('abc')).toBe(0)
    expect(toNumber(null)).toBe(0)
    expect(toNumber('')).toBe(0)
  })
})

describe('parseJalali', () => {
  const at = (jy: number, jm: number, jd: number) => jalaliToDate(jy, jm, jd).getTime()

  it('parses ASCII dates', () => {
    expect(parseJalali('1405/9/10')?.getTime()).toBe(at(1405, 9, 10))
  })

  it('parses Persian and Arabic-Indic digits', () => {
    expect(parseJalali('۱۴۰۵/۰۹/۱۰')?.getTime()).toBe(at(1405, 9, 10))
    expect(parseJalali('١٤٠٥/٩/١٠')?.getTime()).toBe(at(1405, 9, 10))
  })

  it('accepts -, . and / separators', () => {
    expect(parseJalali('1405-9-10')?.getTime()).toBe(at(1405, 9, 10))
    expect(parseJalali('1405.9.10')?.getTime()).toBe(at(1405, 9, 10))
  })

  it('returns local noon, matching jalaliToDate', () => {
    expect(parseJalali('1405/9/10')?.getHours()).toBe(12)
  })

  it('rejects an out-of-range month or day', () => {
    expect(parseJalali('1405/13/1')).toBeNull()
    expect(parseJalali('1405/0/1')).toBeNull()
    expect(parseJalali('1405/1/0')).toBeNull()
    expect(parseJalali('1405/1/32')).toBeNull()
  })

  it('rejects day 31 in the second half of the year', () => {
    expect(parseJalali('1405/7/31')).toBeNull()
    expect(parseJalali('1405/12/31')).toBeNull()
  })

  it('rejects 30 Esfand in a non-leap year but accepts it in a leap year', () => {
    expect(parseJalali('1404/12/30')).toBeNull()
    expect(parseJalali('1403/12/30')?.getTime()).toBe(at(1403, 12, 30))
  })

  it('rejects years outside 1300-1500', () => {
    expect(parseJalali('1299/1/1')).toBeNull()
    expect(parseJalali('1501/1/1')).toBeNull()
  })

  it('accepts the 1300 and 1500 boundaries', () => {
    expect(parseJalali('1300/1/1')).not.toBeNull()
    expect(parseJalali('1500/1/1')).not.toBeNull()
  })

  it('rejects garbage', () => {
    expect(parseJalali('')).toBeNull()
    expect(parseJalali('not a date')).toBeNull()
    expect(parseJalali('1405')).toBeNull()
    expect(parseJalali('1405/9')).toBeNull()
  })
})

describe('fmtJFa', () => {
  it('formats Jalali dates with Persian digits and zero padding', () => {
    expect(fmtJFa(jalaliToDate(1405, 9, 10))).toBe('۱۴۰۵/۰۹/۱۰')
    expect(fmtJFa(jalaliToDate(1405, 1, 5))).toBe('۱۴۰۵/۰۱/۰۵')
  })
})

describe('todayJalaliStr', () => {
  afterEach(() => vi.useRealTimers())

  it('returns today in Jalali without padding', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 1, 10, 0, 0))
    expect(todayJalaliStr()).toBe('1405/9/10')
  })
})

describe('daysUntil', () => {
  afterEach(() => vi.useRealTimers())

  it('counts today, tomorrow and yesterday', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 1, 10, 0, 0))
    expect(daysUntil(new Date(2026, 11, 1))).toBe(0)
    expect(daysUntil(new Date(2026, 11, 2))).toBe(1)
    expect(daysUntil(new Date(2026, 10, 30))).toBe(-1)
  })

  it('ignores the time of day on both sides', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 1, 23, 59, 0))
    expect(daysUntil(new Date(2026, 11, 1, 0, 0, 0))).toBe(0)
    expect(daysUntil(new Date(2026, 11, 2, 0, 0, 0))).toBe(1)
  })
})

describe('gasStatusInfo', () => {
  it('maps known statuses', () => {
    expect(gasStatusInfo('REQUESTED')).toEqual({ label: 'درخواست گاز', cls: 'mut' })
    expect(gasStatusInfo('DELIVERED')).toEqual({ label: 'تخلیه گاز', cls: 'warn' })
    expect(gasStatusInfo('SETTLED')).toEqual({ label: 'تسویه گاز', cls: 'ok' })
  })

  it('defaults null, undefined and unknown statuses to DELIVERED', () => {
    expect(gasStatusInfo(null)).toEqual(gasStatusLabels.DELIVERED)
    expect(gasStatusInfo(undefined)).toEqual(gasStatusLabels.DELIVERED)
    expect(gasStatusInfo('SOMETHING')).toEqual(gasStatusLabels.DELIVERED)
  })
})
