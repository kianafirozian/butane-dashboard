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

// The DB stores rial; the UI works in toman. 1 toman = 10 rial.
export const tomanToRial = (toman: number): bigint => BigInt(Math.round(toman * 10))

export function rialToToman(rial: bigint | number): bigint {
  const v = typeof rial === 'bigint' ? rial : BigInt(Math.round(rial))
  const five = BigInt(5)
  const ten = BigInt(10)
  const half = v < BigInt(0) ? -five : five
  return (v + half) / ten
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

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه']
const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده']
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود']
const HUNDREDS = ['', 'یکصد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد']
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون', 'کوادریلیون']

function under1000(n: number) {
  const parts: string[] = []
  if (n >= 100) parts.push(HUNDREDS[Math.floor(n / 100)] ?? '')
  const r = n % 100
  if (r >= 10 && r < 20) parts.push(TEENS[r - 10] ?? '')
  else {
    if (r >= 20) parts.push(TENS[Math.floor(r / 10)] ?? '')
    if (r % 10) parts.push(ONES[r % 10] ?? '')
  }
  return parts.join(' و ')
}

// 150000000 -> "یکصد و پنجاه میلیون", so a typed amount can be read back before saving.
export function numberToWords(value: number | bigint): string {
  let v = typeof value === 'bigint' ? value : BigInt(Math.round(value))
  if (v === BigInt(0)) return 'صفر'
  const negative = v < BigInt(0)
  if (negative) v = -v
  const groups: string[] = []
  for (let i = 0; v > BigInt(0); i++, v /= BigInt(1000)) {
    const g = Number(v % BigInt(1000))
    if (!g) continue
    const words = i === 1 && g === 1 ? '' : under1000(g)
    groups.unshift([words, SCALES[i] ?? ''].filter(Boolean).join(' '))
  }
  return (negative ? 'منفی ' : '') + groups.join(' و ')
}

// Multiply a decimal quantity by a rial price, rounding once to the nearest rial.
export function lineTotalRial(quantity: number, unitPrice: bigint): bigint {
  const [digits, fraction = ''] = String(quantity).split('.')
  if (!digits || !/^\d+$/.test(digits + fraction)) return BigInt(0)
  const scale = BigInt(10) ** BigInt(fraction.length)
  return (BigInt(digits + fraction) * unitPrice + scale / BigInt(2)) / scale
}
