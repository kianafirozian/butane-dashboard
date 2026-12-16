import { gasStatusLabels } from '@butane/shared/format'

// "مخزن ۲ تن (شجاعی)"; empty when the client has no tank model.
export function tankLabel(m: { name: string; brand: string | null } | null | undefined) {
  if (!m) return ''
  return m.brand ? `${m.name} (${m.brand})` : m.name
}

export const gasStatusOptions = Object.entries(gasStatusLabels).map(([value, { label }]) => ({ value, label }))

export const invoiceLabels = { GAS: 'گاز', TANK: 'مخزن', PACKAGE: 'پکیج', PRODUCT: 'تجهیزات' }
