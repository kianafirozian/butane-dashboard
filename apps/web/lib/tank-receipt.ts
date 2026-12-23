import { normalizeFa } from '@butane/shared/format'

export const tankExtras = [
  { name: 'لوله‌کشی سایز ۱/۲ و ۳/۴ اینچ', unit: 'متر' },
  { name: 'لوله‌کشی سایز ۱ اینچ', unit: 'متر' },
  { name: 'لوله‌کشی سایز ۱ و ۱/۴ تا ۲ اینچ', unit: 'متر' },
  { name: 'تهیه و نصب شیر گاز ۱/۲ اینچ', unit: 'عدد' },
  { name: 'تهیه و نصب شیر گاز ۳/۴ اینچ', unit: 'عدد' },
  { name: 'تهیه و نصب شیر گاز ۱ اینچ', unit: 'عدد' },
  { name: 'تهیه و نصب شیر گاز ۱ و ۱/۴ اینچ', unit: 'عدد' },
  { name: 'لوله مسی یا شیلنگ فشار قوی', unit: 'عدد' },
  { name: 'تهیه و نصب رگلاتور', unit: 'عدد' },
  { name: 'نصب و راه‌اندازی مخزن گاز مایع', unit: 'دستگاه' },
  { name: 'هزینه حمل و جابه‌جایی به عهده کارفرما یا پیمانکار', unit: 'دستگاه' },
  { name: 'هزینه تأییدیه', unit: 'دستگاه' },
  { name: 'گاز مایع جهت شارژ اولیه', unit: 'کیلوگرم' },
  { name: 'شیر برقی با اتصالات', unit: 'عدد' },
] as const

export type TankExtra = (typeof tankExtras)[number]

export function findTankExtra(name: string): TankExtra | undefined {
  const key = normalizeFa(name)
  return tankExtras.find((e) => normalizeFa(e.name) === key)
}

export function isWholeUnit(unit: TankExtra['unit']) {
  return unit === 'عدد' || unit === 'دستگاه'
}
