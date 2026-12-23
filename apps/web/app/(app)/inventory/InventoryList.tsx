'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Package, PackageOpen, Pencil, Search, Trash2, Wrench } from 'lucide-react'
import { faNum } from '@butane/shared/format'
import { matchesInventory, type CategoryFilter, type InventoryItem, type StockFilter } from '@/lib/inventory-filter'
import ActionForm from '@/components/ActionForm'
import Amount from '@/components/Amount'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import { Button } from '@/components/ui/button'
import { deleteProductAction } from './actions'
import styles from './inventory.module.css'

type Item = InventoryItem & {
  id: number
  salePrice: string
}

const categories = [
  ['all', 'همه'], ['package', 'پکیج'], ['service', 'خدمات'], ['tank', 'مخزن'],
] as const

const stocks = [
  ['available', 'موجود'], ['low', 'رو به اتمام'], ['out', 'ناموجود'],
] as const

function Stock({ item }: { item: Item }) {
  if (item.isService) return <span className="badge mut">خدمات</span>
  const out = item.stock <= 0
  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <strong dir="ltr">{faNum(item.stock)}</strong>
      {item.stock <= item.lowStock || out ? (
        <span className={out ? 'badge bad' : 'badge warn'}>{out ? 'ناموجود' : 'رو به اتمام'}</span>
      ) : null}
    </div>
  )
}

export default function InventoryList({ items }: { items: Item[] }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [stock, setStock] = useState<StockFilter>('all')
  const searched = items.filter(item => matchesInventory(item, query, 'all'))
  const scoped = searched.filter(item => matchesInventory(item, '', 'all', category))
  const rows = scoped.filter(item => matchesInventory(item, '', stock, category))
  const categoryCount = (key: CategoryFilter) => searched.filter(item => matchesInventory(item, '', 'all', key)).length
  const stockCount = (key: StockFilter) => scoped.filter(item => matchesInventory(item, '', key, category)).length
  return (
    <section className="card mb-4 overflow-hidden p-0" aria-label="فهرست کالاها">
      <div className={styles.toolbar}>
        <label className="relative flex min-w-0 items-center">
          <Search className="absolute right-3 text-muted-foreground" size={18} aria-hidden />
          <input type="search" className="input pr-10" placeholder="جستجوی کالا یا دسته"
            aria-label="جستجوی کالا یا دسته" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div className={styles.groups}>
          <div className={styles.filters} role="group" aria-label="دسته کالا">
            {categories.map(([key, label]) => (
              <Button key={key} variant="ghost" size="sm" aria-pressed={key === category}
                onClick={() => { setCategory(key); setStock('all') }}>
                {label}
                <span>{faNum(categoryCount(key))}</span>
              </Button>
            ))}
          </div>
          {category !== 'service' && (
            <div className={styles.filters} role="group" aria-label="وضعیت موجودی">
              {stocks.map(([key, label]) => (
                <Button key={key} variant="ghost" size="sm" aria-pressed={key === stock}
                  onClick={() => setStock(current => current === key ? 'all' : key)}>
                  {label}
                  <span>{faNum(stockCount(key))}</span>
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
      <table className={styles.list}>
        <thead>
          <tr><th>کالا</th><th>موجودی</th><th className="num">قیمت فروش (تومان)</th><th>عملیات</th></tr>
        </thead>
        <tbody>
          {rows.map(item => {
            const Icon = item.isService ? Wrench : Package
            return (
              <tr key={item.id}>
                <td className={styles.identity}>
                  <div className="flex items-center gap-3">
                    <span className={styles.symbol}><Icon size={20} aria-hidden /></span>
                    <div className="min-w-0">
                      <strong>{item.name}</strong>
                      <div className="small">{item.category}</div>
                    </div>
                  </div>
                </td>
                <td className={styles.stock}><Stock item={item} /></td>
                <td className={`num ${styles.price}`}>
                  {item.salePrice === '0' ? <span className="small">بدون قیمت</span> : (
                    <><Amount rial={BigInt(item.salePrice)} /><span className="small"> تومان</span></>
                  )}
                </td>
                <td className={styles.actions}>
                  <div className="flex items-center justify-end gap-1">
                    <Button asChild size="md" variant="secondary" className="px-3">
                      <Link href={`/inventory?product=${item.id}`} replace scroll={false} aria-label={`ویرایش ${item.name}`}>
                        <Pencil size={16} aria-hidden /><span>ویرایش</span>
                      </Link>
                    </Button>
                    <ActionForm action={deleteProductAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <ConfirmSubmit icon={<Trash2 aria-hidden />} ariaLabel={`حذف ${item.name}`} variant="ghost" size="icon"
                        className="hover:bg-destructive-surface hover:text-destructive" title="حذف کالا"
                        description={`«${item.name}» از انبار حذف شود؟ فاکتورهای قبلی باقی می‌مانند.`} confirmLabel="حذف کن" />
                    </ActionForm>
                  </div>
                </td>
              </tr>
            )
          })}
          {!rows.length && <tr><td className="empty" colSpan={4}>
            <PackageOpen className="mx-auto mb-2 block" aria-hidden />
            {items.length ? 'کالایی پیدا نشد.' : 'هنوز کالایی ثبت نشده است.'}
          </td></tr>}
        </tbody>
      </table>
    </section>
  )
}
