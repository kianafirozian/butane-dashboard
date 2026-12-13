import { toJalali, jalaliToDate, fmtJ } from './jalali'

export const faNum = (n: number | bigint) => n.toLocaleString('fa-IR')

export function faDigits(s: string) {
  return s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d] ?? d)
}

// Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII; Arabic decimal sign to '.'.
export function enDigits(s: string) {
  return s
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٫/g, '.')
}

// User-typed amount or quantity -> number, or null if it is not a clean non-negative number.
export function parseAmount(v: unknown, max = 1e15): number | null {
  const t = enDigits(String(v ?? '')).replace(/[\s,٬_]/g, '').replace(/(ریال|تومان)$/, '')
  if (!/^\d+(\.\d+)?$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) && n <= max ? n : null
}

// Same as parseAmount but 0 when invalid, for fields that are validated as "> 0" afterwards.
export const toNumber = (v: unknown) => parseAmount(v) ?? 0

// Arabic-keyboard yeh/kaf to Persian, and trimmed: so "علي" and "علی" match in search.
export function normalizeFa(v: unknown): string {
  return String(v ?? '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ \t\u00a0]+/g, ' ').trim()
}

// Phone: Persian, Arabic-Indic or ASCII digits and separators -> ASCII digits only.
export function normalizePhone(v: unknown): string {
  return enDigits(String(v ?? '')).replace(/\D/g, '')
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
    const d = jalaliToDate(jy, jm, jd)
    const back = toJalali(d)
    // Rejects dates that roll over, e.g. 30 Esfand in a non-leap year.
    return back.jy === jy && back.jm === jm && back.jd === jd ? d : null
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
  return faDigits(`${j.jy}/${j.jm}/${j.jd}`)
}

export function daysUntil(d: Date) {
  const now = new Date()
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((a.getTime() - b.getTime()) / 86400000)
}
