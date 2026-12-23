import { enDigits, fmtJFa, parseJalali } from '@butane/shared/format'

const pad2 = (n: number) => String(n).padStart(2, '0')

export function formatRegisteredAt(d: Date) {
  return {
    registeredDate: fmtJFa(d),
    registeredTime: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
  }
}

export function parseRegisteredAt(dateValue: unknown, timeValue: unknown): Date | null {
  if (dateValue == null || timeValue == null) return null
  const dateText = enDigits(String(dateValue).trim())
  const timeText = enDigits(String(timeValue).trim())
  if (!/^\d{4}[/.-]\d{1,2}[/.-]\d{1,2}$/.test(dateText)) return null
  const day = parseJalali(dateText)
  if (!day) return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeText)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes, 0, 0)
}

export function resolveRegisteredAt(
  dateValue: unknown,
  timeValue: unknown,
  current?: Date | null,
  now: Date = new Date(),
): Date | null {
  if (dateValue == null && timeValue == null) return current ?? now
  if (dateValue == null || timeValue == null) return null
  const parsed = parseRegisteredAt(dateValue, timeValue)
  if (!parsed) return null
  if (current) {
    const saved = formatRegisteredAt(current)
    const next = formatRegisteredAt(parsed)
    if (saved.registeredDate === next.registeredDate && saved.registeredTime === next.registeredTime) return current
  }
  return parsed
}
