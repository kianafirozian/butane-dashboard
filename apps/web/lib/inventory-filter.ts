import { enDigits, normalizeFa } from '@butane/shared/format'

export type StockFilter = 'all' | 'low' | 'out' | 'service'

export type InventoryItem = {
  name: string
  category: string
  stock: number
  lowStock: number
  isService: boolean
}

export const isTankCategory = (name: string | null | undefined) => name === 'مخازن'

const norm = (v: string) => enDigits(normalizeFa(v)).toLowerCase()

export function matchesInventory(item: InventoryItem, query: string, filter: StockFilter): boolean {
  if (filter === 'service') {
    if (!item.isService) return false
  } else if (filter === 'low') {
    if (item.isService || item.stock <= 0 || item.stock > item.lowStock) return false
  } else if (filter === 'out') {
    if (item.isService || item.stock > 0) return false
  }

  const q = norm(query)
  if (!q) return true
  const hay = `${norm(item.name)} ${norm(item.category)}`
  return q.split(' ').every((part) => hay.includes(part))
}
