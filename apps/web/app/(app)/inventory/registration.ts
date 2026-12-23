import { fmtJFa } from '@butane/shared/format'

const tehranClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function formatTehranRegistration(value: Date | string | number = new Date()) {
  const parts = Object.fromEntries(
    tehranClock.formatToParts(new Date(value)).map((part) => [part.type, part.value]),
  )
  const year = Number(parts.year)
  const month = Number(parts.month)
  const day = Number(parts.day)
  return {
    date: fmtJFa(new Date(year, month - 1, day, 12)),
    time: `${parts.hour ?? '00'}:${parts.minute ?? '00'}`,
  }
}
