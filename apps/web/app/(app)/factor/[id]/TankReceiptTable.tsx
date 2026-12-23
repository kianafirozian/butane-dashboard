import Amount from '@/components/Amount'
import { tankExtras } from '@/lib/tank-receipt'
import { faNum, normalizeFa } from '@butane/shared/format'
import styles from './tank-receipt.module.css'

type TankReceiptItem = {
  id: number
  productId: number | null
  name: string
  qty: number
  unitPrice: bigint
  lineTotal: bigint
  product?: {
    tankModel?: {
      capacity?: string | null
    } | null
  } | null
}

function tankCondition(name: string) {
  const normalized = normalizeFa(name)
  if (normalized.includes('دست دوم')) return 'دست دوم'
  if (normalized.includes('کارکرده')) return 'کارکرده'
  if (/(^|\s)نو(\s|$)/.test(normalized)) return 'نو'
  return ''
}

function splitTankName(raw: string) {
  const parts = raw.split('،').map((part) => part.trim()).filter(Boolean)
  const details = parts.filter((part) =>
    part === 'نو' || part === 'دست دوم' || part === 'کارکرده' || part === 'ظرفیت' || part.startsWith('ظرفیت ')
  )
  if (details.length === 0) return { name: raw.trim(), capacity: '', condition: '' }
  const capacityPart = details.find((part) => part.startsWith('ظرفیت'))
  const condition = details.find((part) => part !== capacityPart) ?? ''
  return {
    name: parts.filter((part) => !details.includes(part)).join('، '),
    capacity: capacityPart ? capacityPart.replace(/^ظرفیت\s*/, '') : '',
    condition,
  }
}

export default function TankReceiptTable({ items }: { items: TankReceiptItem[] }) {
  const firstLinkedIndex = items.findIndex((item) => item.productId !== null)
  const tankItem = firstLinkedIndex >= 0 ? items[firstLinkedIndex] : undefined
  const used = new Set<number>(firstLinkedIndex >= 0 ? [firstLinkedIndex] : [])

  const extraRows = tankExtras.map((extra) => {
    const wanted = normalizeFa(extra.name)
    const index = items.findIndex((item, itemIndex) =>
      !used.has(itemIndex) && item.productId === null && normalizeFa(item.name) === wanted
    )
    if (index >= 0) used.add(index)
    return { extra, item: index >= 0 ? items[index] : undefined }
  })

  const extraUnits = new Map(tankExtras.map((extra) => [normalizeFa(extra.name), extra.unit]))
  const appended = items.filter((_, index) => !used.has(index))

  const parsedTank = splitTankName(tankItem?.name?.trim() ?? '')
  const tankTitle = parsedTank.name ? (parsedTank.name.includes('مخزن') ? parsedTank.name : `مخزن ${parsedTank.name}`) : 'مخزن'
  const capacity = parsedTank.capacity || tankItem?.product?.tankModel?.capacity?.trim() || ''
  const condition = parsedTank.condition || tankCondition(parsedTank.name)

  return (
    <table className={styles.receipt} aria-label="اقلام فاکتور مخزن">
      <thead>
        <tr>
          <th>ردیف</th>
          <th>شرح</th>
          <th>تعداد</th>
          <th>واحد</th>
          <th>قیمت واحد (تومان)</th>
          <th>مبلغ کل (تومان)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{faNum(1)}</td>
          <td className={styles.desc}>
            <div className={styles.tankTitle}>{tankTitle}</div>
            <div className={styles.tankDetails}>
              <span>ظرفیت: {capacity ? <span>{capacity}</span> : <span className={styles.blank} />}</span>
              <span>نو / کارکرده: {condition ? <span>{condition}</span> : <span className={styles.blank} />}</span>
            </div>
          </td>
          <td className={styles.center}>{tankItem ? faNum(tankItem.qty) : null}</td>
          <td className={styles.center}>دستگاه</td>
          <td className={styles.num}>{tankItem ? <Amount rial={tankItem.unitPrice} /> : null}</td>
          <td className={styles.num}>{tankItem ? <Amount rial={tankItem.lineTotal} /> : null}</td>
        </tr>
        {extraRows.map(({ extra, item }, index) => (
          <tr key={item ? item.id : `extra-${index}`}>
            <td>{faNum(index + 2)}</td>
            <td className={styles.desc}>{extra.name}</td>
            <td className={styles.center}>{item ? faNum(item.qty) : null}</td>
            <td className={styles.center}>{extra.unit}</td>
            <td className={styles.num}>{item ? <Amount rial={item.unitPrice} /> : null}</td>
            <td className={styles.num}>{item ? <Amount rial={item.lineTotal} /> : null}</td>
          </tr>
        ))}
        {appended.map((item, index) => (
          <tr key={item.id}>
            <td>{faNum(extraRows.length + index + 2)}</td>
            <td className={styles.desc}>{item.name}</td>
            <td className={styles.center}>{faNum(item.qty)}</td>
            <td className={styles.center}>{extraUnits.get(normalizeFa(item.name)) ?? ''}</td>
            <td className={styles.num}><Amount rial={item.unitPrice} /></td>
            <td className={styles.num}><Amount rial={item.lineTotal} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
