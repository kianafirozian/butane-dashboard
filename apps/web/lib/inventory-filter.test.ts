import { expect, test } from 'vitest'
import { isTankCategory, matchesInventory, type CategoryFilter, type InventoryItem } from './inventory-filter'

const item = (over: Partial<InventoryItem> = {}): InventoryItem => ({
  name: 'شیر مخزن',
  category: 'شیرآلات',
  stock: 5,
  lowStock: 3,
  isService: false,
  ...over,
})

test('search matches name and category with Persian yeh and kaf', () => {
  expect(matchesInventory(item({ name: 'شير مخزن' }), 'شیر', 'all')).toBe(true)
  expect(matchesInventory(item({ category: 'شيرآلات' }), 'شیر', 'all')).toBe(true)
  expect(matchesInventory(item(), 'شیر شیرآلات', 'all')).toBe(true)
  expect(matchesInventory(item(), 'شیر گاز', 'all')).toBe(false)
})

test('digits match across Persian, Arabic-Indic and ASCII', () => {
  const it = item({ name: 'مخزن ۹۰۰۰ لیتری' })
  expect(matchesInventory(it, '9000', 'all')).toBe(true)
  expect(matchesInventory(it, '۹۰۰۰', 'all')).toBe(true)
  expect(matchesInventory(it, '٩٠٠٠', 'all')).toBe(true)
  expect(matchesInventory(it, '400', 'all')).toBe(false)
})

test('only the tank category counts as tanks', () => {
  expect(isTankCategory('مخازن')).toBe(true)
  expect(isTankCategory('پکیج')).toBe(false)
  expect(isTankCategory('لوازم')).toBe(false)
  expect(isTankCategory(null)).toBe(false)
})

test('empty query matches everything', () => {
  expect(matchesInventory(item(), '', 'all')).toBe(true)
  expect(matchesInventory(item({ isService: true }), '  ', 'all')).toBe(true)
})

test('low stock is positive stock at or below threshold, never services', () => {
  expect(matchesInventory(item({ stock: 1, lowStock: 3 }), '', 'low')).toBe(true)
  expect(matchesInventory(item({ stock: 3, lowStock: 3 }), '', 'low')).toBe(true)
  expect(matchesInventory(item({ stock: 4, lowStock: 3 }), '', 'low')).toBe(false)
  expect(matchesInventory(item({ stock: 0, lowStock: 3 }), '', 'low')).toBe(false)
  expect(matchesInventory(item({ stock: -2, lowStock: 3 }), '', 'low')).toBe(false)
  expect(matchesInventory(item({ stock: 1, lowStock: 3, isService: true }), '', 'low')).toBe(false)
})

test('out of stock is zero or less, never services', () => {
  expect(matchesInventory(item({ stock: 0 }), '', 'out')).toBe(true)
  expect(matchesInventory(item({ stock: -1 }), '', 'out')).toBe(true)
  expect(matchesInventory(item({ stock: 1 }), '', 'out')).toBe(false)
  expect(matchesInventory(item({ stock: 0, isService: true }), '', 'out')).toBe(false)
})

test('service category picks only services, including zero stock', () => {
  const service: CategoryFilter = 'service'
  expect(matchesInventory(item({ isService: true, stock: 0 }), '', 'all', service)).toBe(true)
  expect(matchesInventory(item({ isService: false }), '', 'all', service)).toBe(false)
  expect(matchesInventory(item({ isService: true, category: 'پکیج' }), '', 'all', service)).toBe(true)
})

test('filter and search apply together', () => {
  const low = item({ stock: 2, lowStock: 3 })
  expect(matchesInventory(low, 'مخزن', 'low')).toBe(true)
  expect(matchesInventory(low, 'شیرآلات', 'all')).toBe(true)
  expect(matchesInventory(low, 'مخزن', 'out')).toBe(false)
  expect(matchesInventory(low, 'شیر', 'all', 'service')).toBe(false)
})

test('available is positive stock, including low, never services', () => {
  expect(matchesInventory(item({ stock: 5 }), '', 'available')).toBe(true)
  expect(matchesInventory(item({ stock: 1, lowStock: 3 }), '', 'available')).toBe(true)
  expect(matchesInventory(item({ stock: 0 }), '', 'available')).toBe(false)
  expect(matchesInventory(item({ stock: -1 }), '', 'available')).toBe(false)
  expect(matchesInventory(item({ stock: 5, isService: true }), '', 'available')).toBe(false)
})

test('category defaults to all and accepts an explicit all', () => {
  const packageItem = item({ category: 'پکیج' })
  const tank = item({ category: 'مخازن' })
  const other = item({ category: 'شیرآلات' })
  expect(matchesInventory(packageItem, '', 'all')).toBe(true)
  expect(matchesInventory(tank, '', 'all')).toBe(true)
  expect(matchesInventory(other, '', 'all')).toBe(true)
  expect(matchesInventory(packageItem, '', 'all', 'all')).toBe(true)
  expect(matchesInventory(tank, '', 'all', 'all')).toBe(true)
  expect(matchesInventory(other, '', 'all', 'all')).toBe(true)
})

test('package is exactly پکیج', () => {
  const packageCategory: CategoryFilter = 'package'
  expect(matchesInventory(item({ category: 'پکیج' }), '', 'all', packageCategory)).toBe(true)
  expect(matchesInventory(item({ category: 'لوازم پکیج' }), '', 'all', packageCategory)).toBe(false)
  expect(matchesInventory(item({ category: 'پکیج دیواری' }), '', 'all', packageCategory)).toBe(false)
  expect(matchesInventory(item({ category: 'مخازن' }), '', 'all', packageCategory)).toBe(false)
})

test('tank is exactly مخازن', () => {
  const tankCategory: CategoryFilter = 'tank'
  expect(matchesInventory(item({ category: 'مخازن' }), '', 'all', tankCategory)).toBe(true)
  expect(matchesInventory(item({ category: 'پکیج' }), '', 'all', tankCategory)).toBe(false)
  expect(matchesInventory(item({ category: 'مخزن' }), '', 'all', tankCategory)).toBe(false)
  expect(matchesInventory(item({ category: 'لوازم' }), '', 'all', tankCategory)).toBe(false)
})

test('package and tank are physical only, while all includes accessories and services', () => {
  expect(matchesInventory(item({ category: 'پکیج', isService: true }), '', 'all', 'package')).toBe(false)
  expect(matchesInventory(item({ category: 'مخازن', isService: true }), '', 'all', 'tank')).toBe(false)
  expect(matchesInventory(item({ category: 'شیرآلات', isService: false }), '', 'all', 'all')).toBe(true)
  expect(matchesInventory(item({ category: 'سرویس', isService: true }), '', 'all', 'all')).toBe(true)
})

test('category intersects with stock filter', () => {
  expect(matchesInventory(item({ category: 'پکیج', stock: 2, lowStock: 3 }), '', 'available', 'package')).toBe(true)
  expect(matchesInventory(item({ category: 'پکیج', stock: 0 }), '', 'available', 'package')).toBe(false)
  expect(matchesInventory(item({ category: 'مخازن', stock: 2, lowStock: 3 }), '', 'low', 'tank')).toBe(true)
  expect(matchesInventory(item({ category: 'مخازن', stock: 4, lowStock: 3 }), '', 'low', 'tank')).toBe(false)
  expect(matchesInventory(item({ category: 'پکیج', stock: 0 }), '', 'out', 'package')).toBe(true)
  expect(matchesInventory(item({ category: 'مخازن', stock: 0 }), '', 'out', 'package')).toBe(false)
  expect(matchesInventory(item({ category: 'سرویس', isService: true }), '', 'available', 'service')).toBe(false)
  expect(matchesInventory(item({ category: 'سرویس', isService: true }), '', 'all', 'service')).toBe(true)
  expect(matchesInventory(item({ category: 'پکیج', isService: true }), '', 'all', 'package')).toBe(false)
})

test('category intersects with search', () => {
  const tank = item({ name: 'مخزن ۹۰۰۰ لیتری', category: 'مخازن' })
  expect(matchesInventory(tank, '9000', 'all', 'tank')).toBe(true)
  expect(matchesInventory(tank, '9000', 'all', 'package')).toBe(false)
  expect(matchesInventory(tank, 'شیر', 'all', 'tank')).toBe(false)
  const packageItem = item({ name: 'پکیج ایران رادیاتور', category: 'پکیج' })
  expect(matchesInventory(packageItem, 'ایران', 'all', 'package')).toBe(true)
  expect(matchesInventory(packageItem, 'ایران', 'all', 'tank')).toBe(false)
})
