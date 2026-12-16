import { expect, test } from 'vitest'
import { toJalali } from './jalali'
import { enDigits, faNum, lineTotalRial, normalizeFa, normalizePhone, numberToWords, parseAmount, parseJalali, rialToToman, toNumber, tomanToRial } from './format'

test('digits: Persian, Arabic-Indic and ASCII', () => {
  expect(enDigits('۱۲۳')).toBe('123')
  expect(enDigits('١٢٣')).toBe('123')
  expect(parseAmount('۵۰۰۰۰۰')).toBe(500000)
  expect(parseAmount('٥٠٠٠٠٠')).toBe(500000)
  expect(parseAmount('5۰۰0')).toBe(5000)
})

test('separators and a trailing unit', () => {
  expect(parseAmount('1,234,567')).toBe(1234567)
  expect(parseAmount('۱٬۲۳۴٬۵۶۷')).toBe(1234567)
  expect(parseAmount('1 234')).toBe(1234)
  expect(parseAmount('1_000')).toBe(1000)
  expect(parseAmount('500000 ریال')).toBe(500000)
  expect(parseAmount('12.5')).toBe(12.5)
  expect(parseAmount('۱۲٫۵')).toBe(12.5)
})

test('amounts: rejects what is not a clean non-negative number', () => {
  expect(parseAmount('-5')).toBeNull()
  expect(parseAmount('Infinity')).toBeNull()
  expect(parseAmount('NaN')).toBeNull()
  expect(parseAmount('1e5')).toBeNull()
  expect(parseAmount('abc')).toBeNull()
  expect(parseAmount('')).toBeNull()
  expect(parseAmount(null)).toBeNull()
  expect(parseAmount('2000000', 1e6)).toBeNull()
  expect(toNumber('abc')).toBe(0)
})

test('phone numbers: digits are normalized', () => {
  expect(normalizePhone('۰۹۱۲۳۴۵۶۷۸۹')).toBe('09123456789')
  expect(normalizePhone('٠٩١٢٣٤٥٦٧٨٩')).toBe('09123456789')
  expect(normalizePhone('0912 345 6789')).toBe('09123456789')
  expect(normalizePhone('+98 912-345-6789')).toBe('989123456789')
  expect(normalizePhone(null)).toBe('')
})

test('jalali dates', () => {
  expect(parseJalali('1405/9/10')).toBeInstanceOf(Date)
  expect(parseJalali('۱۴۰۵/۰۹/۱۰')?.getTime()).toBe(parseJalali('1405/9/10')?.getTime())
  expect(parseJalali('1405-9-10')).toBeInstanceOf(Date)
  expect(parseJalali('1405.9.10')).toBeInstanceOf(Date)
})

test('jalali dates: rejects out-of-range and rolled-over days', () => {
  expect(parseJalali('1405/13/1')).toBeNull()
  expect(parseJalali('1405/7/31')).toBeNull()
  expect(parseJalali('1405/0/1')).toBeNull()
  expect(parseJalali('1200/1/1')).toBeNull()
  expect(parseJalali('abc')).toBeNull()
  expect(parseJalali('')).toBeNull()
  expect(parseJalali('1403/12/30')).not.toBeNull()
  expect(parseJalali('1404/12/30')).toBeNull()
})

test('persian text: Arabic yeh and kaf, extra spaces', () => {
  expect(normalizeFa('علي  كريمي ')).toBe('علی کریمی')
  expect(normalizeFa('موسى')).toBe('موسی')
  expect(normalizeFa(null)).toBe('')
})

test('faNum formats bigint without going through Number', () => {
  expect(faNum(BigInt('12345678901234567'))).toBe('۱۲٬۳۴۵٬۶۷۸٬۹۰۱٬۲۳۴٬۵۶۷')
})

test('00:30 in Tehran is already the next Jalali day (TZ is set)', () => {
  expect(process.env.TZ).toBe('Asia/Tehran')
  const late = new Date('2026-12-13T21:00:00Z')
  expect(toJalali(late).jd).toBe(toJalali(new Date('2026-12-14T08:00:00Z')).jd)
})

test('numbers in Persian words', () => {
  expect(numberToWords(0)).toBe('صفر')
  expect(numberToWords(15)).toBe('پانزده')
  expect(numberToWords(105)).toBe('یکصد و پنج')
  expect(numberToWords(1000)).toBe('هزار')
  expect(numberToWords(2025)).toBe('دو هزار و بیست و پنج')
  expect(numberToWords(150_000_000)).toBe('یکصد و پنجاه میلیون')
  expect(numberToWords(1_001_000)).toBe('یک میلیون و هزار')
  expect(numberToWords(BigInt('12345000000'))).toBe('دوازده میلیارد و سیصد و چهل و پنج میلیون')
})

test('toman and rial conversion', () => {
  expect(tomanToRial(1500)).toBe(BigInt(15000))
  expect(tomanToRial(0.5)).toBe(BigInt(5))
  expect(rialToToman(BigInt(15000))).toBe(BigInt(1500))
  expect(rialToToman(BigInt(15004))).toBe(BigInt(1500))
  expect(rialToToman(BigInt(15005))).toBe(BigInt(1501))
  expect(rialToToman(BigInt(-15005))).toBe(BigInt(-1501))
})

test('invoice lines multiply in rial before rounding to toman', () => {
  expect(lineTotalRial(12.5, tomanToRial(2000))).toBe(BigInt(250000))
  expect(lineTotalRial(1.005, BigInt(100))).toBe(BigInt(101))
  expect(lineTotalRial(3, BigInt('9007199254740993'))).toBe(BigInt('27021597764222979'))
  expect(numberToWords(rialToToman(lineTotalRial(2, tomanToRial(3000)) + tomanToRial(2500)))).toBe('هشت هزار و پانصد')
})
