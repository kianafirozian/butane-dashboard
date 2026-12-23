'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, PackageOpen } from 'lucide-react'
import { faNum } from '@butane/shared/format'
import { Button } from '@/components/ui/button'
import styles from './low-stock.module.css'

export type LowStockItem = { id: number; name: string; stock: number; lowStock: number }

type GroupId = 'out' | 'low'
type Group = { id: GroupId; label: string; items: LowStockItem[] }

export default function LowStock({ items }: { items: LowStockItem[] }) {
  const [active, setActive] = useState<GroupId | null>(null)
  if (!items.length) return null

  const groups = [
    { id: 'out' as const, label: 'ناموجود', items: items.filter((p) => p.stock <= 0) },
    { id: 'low' as const, label: 'رو به اتمام', items: items.filter((p) => p.stock > 0) },
  ].filter((g) => g.items.length > 0) as Group[]

  const activeGroup = groups.find((g) => g.id === active) ?? null

  return (
    <section className={`card ${styles.card}`} aria-labelledby="low-stock-title">
      <header className={styles.head}>
        <div className={styles.title}>
          <span className={styles.iconBox}>
            <PackageOpen aria-hidden="true" />
          </span>
          <h3 id="low-stock-title">موجودی کم</h3>
        </div>

        <div className={styles.pills}>
          {groups.map((g) => {
            const selected = active === g.id
            return (
              <button
                key={g.id}
                type="button"
                className={`${styles.pill} ${g.id === 'out' ? styles.pillOut : styles.pillLow} ${selected ? styles.selected : ''}`}
                aria-expanded={selected}
                aria-controls={`low-stock-${g.id}`}
                onClick={() => setActive((prev) => (prev === g.id ? null : g.id))}
              >
                <span>{g.label}</span>
                <span>{faNum(g.items.length)}</span>
                <ChevronDown className={selected ? styles.up : undefined} aria-hidden="true" />
              </button>
            )
          })}
        </div>

        <Button asChild variant="outline" size="sm" className={styles.action}>
          <Link href="/inventory?receipt=1">ثبت رسید ورود</Link>
        </Button>
      </header>

      {activeGroup && (
        <ul id={`low-stock-${activeGroup.id}`} className={styles.list}>
          {activeGroup.items.map((p) => (
            <li className={styles.row} key={p.id}>
              <span className={styles.name}>{p.name}</span>
              <span className={styles.stock}>
                موجودی <b>{faNum(p.stock)}</b>
              </span>
              <span className={styles.limit}>حد هشدار {faNum(p.lowStock)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
