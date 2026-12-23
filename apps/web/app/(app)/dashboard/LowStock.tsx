'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { faNum } from '@butane/shared/format'
import { Button } from '@/components/ui/button'
import styles from './low-stock.module.css'

export type LowStockItem = { id: number; name: string; stock: number; lowStock: number }

const PREVIEW = 4

export default function LowStock({ items }: { items: LowStockItem[] }) {
  const [expanded, setExpanded] = useState(false)
  if (!items.length) return null

  const visible = expanded ? items : items.slice(0, PREVIEW)
  const remaining = items.length - PREVIEW

  return (
    <section className={`card ${styles.card}`} aria-labelledby="low-stock-title">
      <div className={`rowsplit ${styles.head}`}>
        <div className={styles.title}>
          <h3 id="low-stock-title">موجودی کم</h3>
          <span className={styles.total}>{faNum(items.length)} کالا</span>
        </div>
        <Button asChild variant="outline" size="md">
          <Link href="/inventory?receipt=1">ثبت رسید ورود</Link>
        </Button>
      </div>

      <div id="low-stock-list" className={styles.ledger}>
        <div className={styles.cols} aria-hidden="true">
          <span>کالا</span>
          <span>موجودی</span>
          <span>حد هشدار</span>
          <span>وضعیت</span>
        </div>
        {visible.map((p) => {
          const out = p.stock <= 0
          return (
            <div className={styles.row} key={p.id}>
              <span className={styles.name}>{p.name}</span>
              <span className={styles.qty} data-label="موجودی">
                <b>{faNum(p.stock)}</b>
              </span>
              <span className={styles.limit} data-label="حد هشدار">{faNum(p.lowStock)}</span>
              <span className={styles.state}>
                <span className={out ? 'badge bad' : 'badge warn'}>{out ? 'ناموجود' : 'رو به اتمام'}</span>
              </span>
            </div>
          )
        })}
      </div>

      {remaining > 0 && (
        <div className={styles.more}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            aria-controls="low-stock-list"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'بستن' : `نمایش ${faNum(remaining)} کالای دیگر`}
            <ChevronDown className={expanded ? styles.up : undefined} aria-hidden="true" />
          </Button>
        </div>
      )}
    </section>
  )
}
