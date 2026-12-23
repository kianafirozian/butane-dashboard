import { expect, test } from 'vitest'
import { matchesInventory, type InventoryItem } from './inventory-filter'

const item = (over: Partial<InventoryItem> = {}): InventoryItem => ({
  name: 'شیر مخزن',
  category: 'شیرآلات',
  model: 'هیوندای',
  stock: 5,
  lowStock: 3,
  isService: false,
  ...over,
})

test('search matches name, category and model with Persian yeh and kaf', () => {
  expect(matchesInventory(item({ name: 'شير مخزن' }), 'شیر', 'all')).toBe(true)
  expect(matchesInventory(item({ category: 'شيرآلات' }), 'شیر', 'all')).toBe(true)
  expect(matchesInventory(item({ model: 'هیوندای' }), 'هيونداي', 'all')).toBe(true)
  expect(matchesInventory(item(), 'شیر هیوندای', 'all')).toBe(true)
  expect(matchesInventory(item(), 'شیر گاز', 'all')).toBe(false)
})

test('digits match across Persian, Arabic-Indic and ASCII', () => {
  const it = item({ name: 'مخزن ۹۰۰۰ لیتری', model: '۳۰۰' })
  expect(matchesInventory(it, '9000', 'all')).toBe(true)
  expect(matchesInventory(it, '۹۰۰۰', 'all')).toBe(true)
  expect(matchesInventory(it, '٣٠٠', 'all')).toBe(true)
  expect(matchesInventory(it, '400', 'all')).toBe(false)
})

test('empty query matches everything', () => {
  expect(matchesInventory(item(), '', 'all')).toBe(true)
  expect(matchesInventory(item({ isService: true }), '  ', 'service')).toBe(true)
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

test('service filter picks only services, including zero stock', () => {
  expect(matchesInventory(item({ isService: true, stock: 0 }), '', 'service')).toBe(true)
  expect(matchesInventory(item({ isService: false }), '', 'service')).toBe(false)
})

test('filter and search apply together', () => {
  const low = item({ stock: 2, lowStock: 3 })
  expect(matchesInventory(low, 'مخزن', 'low')).toBe(true)
  expect(matchesInventory(low, 'هیوندای', 'all')).toBe(true)
  expect(matchesInventory(low, 'مخزن', 'out')).toBe(false)
  expect(matchesInventory(low, 'شیر', 'service')).toBe(false)
})
