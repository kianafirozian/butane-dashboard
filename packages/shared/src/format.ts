import { toJalali, jalaliToDate, fmtJ } from './jalali'

export const faNum = (n: number) => n.toLocaleString('fa-IR')

export function faDigits(s: string) {
  return s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d] ?? d)
}

export function enDigits(s: string) {
  return s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
}

export function fmtJFa(d: Date) {
  return faDigits(fmtJ(d))
}

// "1405/9/10" یا "۱۴۰۵/۰۹/۱۰" -> Date
export function parseJalali(s: string): Date | null {
  const parts = enDigits(String(s)).split(/[\/\-.]/).map((p) => parseInt(p, 10))
  if (parts.length < 3 || parts.some((p) => isNaN(p))) return null
  const jy = parts[0] ?? NaN
  const jm = parts[1] ?? NaN
  const jd = parts[2] ?? NaN
  if (isNaN(jy) || isNaN(jm) || isNaN(jd)) return null
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12 || jd < 1 || jd > 31) return null
  if (jm > 6 && jd > 30) return null
  try {
    return jalaliToDate(jy, jm, jd)
  } catch {
    return null
  }
}

export const gasStatusLabels: Record<string, { label: string; cls: string }> = {
  REQUESTED: { label: 'درخواست گاز', cls: 'mut' },
  DELIVERED: { label: 'تخلیه گاز', cls: 'warn' },
  SETTLED: { label: 'تسویه گاز', cls: 'ok' },
}

export function gasStatusInfo(status: string | null | undefined) {
  return gasStatusLabels[status ?? 'DELIVERED'] ?? { label: 'تخلیه گاز', cls: 'warn' }
}

export function todayJalaliStr() {
  const j = toJalali(new Date())
  return `${j.jy}/${j.jm}/${j.jd}`
}

export function daysUntil(d: Date) {
  const now = new Date()
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((a.getTime() - b.getTime()) / 86400000)
}
