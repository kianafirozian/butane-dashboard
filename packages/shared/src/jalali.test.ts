import { describe, expect, it } from 'vitest'
import { fmtJ, jalaliToDate, monthNames, monthRange, toGregorian, toJalali } from './jalali'

const gregorian = (jy: number, jm: number, jd: number) => toGregorian(jy, jm, jd)

const local = (gy: number, gm: number, gd: number, h = 0, min = 0, s = 0, ms = 0) =>
  new Date(gy, gm - 1, gd, h, min, s, ms)

describe('known Jalali/Gregorian pairs', () => {
  it('converts 1 Farvardin', () => {
    expect(gregorian(1403, 1, 1)).toEqual({ gy: 2024, gm: 3, gd: 20 })
    expect(gregorian(1404, 1, 1)).toEqual({ gy: 2025, gm: 3, gd: 21 })
  })

  it('converts 10 Azar 1405', () => {
    expect(gregorian(1405, 9, 10)).toEqual({ gy: 2026, gm: 12, gd: 1 })
  })

  it('converts back with toJalali', () => {
    expect(toJalali(local(2024, 3, 20))).toEqual({ jy: 1403, jm: 1, jd: 1 })
    expect(toJalali(local(2026, 12, 1))).toEqual({ jy: 1405, jm: 9, jd: 10 })
  })
})

describe('toJalali/toGregorian round-trip', () => {
  it('round-trips every day for about three years', () => {
    const start = local(2024, 3, 20)
    for (let i = 0; i < 1100; i += 1) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
      const j = toJalali(d)
      expect(toGregorian(j.jy, j.jm, j.jd)).toEqual({
        gy: d.getFullYear(),
        gm: d.getMonth() + 1,
        gd: d.getDate(),
      })
    }
  })

  it('ignores the time of day', () => {
    expect(toJalali(local(2026, 12, 1, 0, 0, 0))).toEqual(toJalali(local(2026, 12, 1, 23, 59, 59)))
  })
})

describe('jalaliToDate', () => {
  it('returns local noon for a known date', () => {
    const d = jalaliToDate(1405, 9, 10)
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([2026, 12, 1])
    expect(d.getHours()).toBe(12)
    expect(d.getMinutes()).toBe(0)
  })
})

describe('fmtJ', () => {
  it('zero-pads month and day', () => {
    expect(fmtJ(jalaliToDate(1405, 9, 10))).toBe('1405/09/10')
    expect(fmtJ(jalaliToDate(1405, 1, 5))).toBe('1405/01/05')
  })
})

describe('monthNames', () => {
  it('has the twelve Persian month names in order', () => {
    expect(monthNames).toHaveLength(12)
    expect(monthNames[0]).toBe('فروردین')
    expect(monthNames[11]).toBe('اسفند')
  })
})

describe('monthRange', () => {
  it('starts and ends at local midnight', () => {
    const { start, end } = monthRange(1405, 9)
    const s = gregorian(1405, 9, 1)
    const e = gregorian(1405, 10, 1)
    expect(start).toEqual(local(s.gy, s.gm, s.gd))
    expect(end).toEqual(local(e.gy, e.gm, e.gd))
    expect(start.getHours()).toBe(0)
    expect(end.getHours()).toBe(0)
  })

  it('includes day 1 at both 00:00 and 09:00', () => {
    const { start, end } = monthRange(1405, 9)
    const d = gregorian(1405, 9, 1)
    for (const hour of [0, 9]) {
      const t = local(d.gy, d.gm, d.gd, hour)
      expect(t.getTime()).toBeGreaterThanOrEqual(start.getTime())
      expect(t.getTime()).toBeLessThan(end.getTime())
    }
  })

  it('does not count day 1 09:00 in the previous month', () => {
    const d = gregorian(1405, 9, 1)
    const t = local(d.gy, d.gm, d.gd, 9)
    const prev = monthRange(1405, 8)
    expect(t.getTime()).toBeGreaterThanOrEqual(prev.end.getTime())
  })

  it('includes the last day up to 23:59:59.999 and excludes the next month', () => {
    const { start, end } = monthRange(1405, 9)
    const last = gregorian(1405, 9, 30)
    const late = local(last.gy, last.gm, last.gd, 23, 59, 59, 999)
    expect(late.getTime()).toBeGreaterThanOrEqual(start.getTime())
    expect(late.getTime()).toBeLessThan(end.getTime())
    const next = gregorian(1405, 10, 1)
    expect(local(next.gy, next.gm, next.gd).getTime()).toBe(end.getTime())
  })

  it('rolls over from Esfand to the next year', () => {
    const { start, end } = monthRange(1405, 12)
    const s = gregorian(1405, 12, 1)
    const e = gregorian(1406, 1, 1)
    expect(start).toEqual(local(s.gy, s.gm, s.gd))
    expect(end).toEqual(local(e.gy, e.gm, e.gd))
  })
})
