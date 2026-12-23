import { invoiceLabels } from '@/lib/labels'
import Link from 'next/link'
import { db, clients, cheques, products, sales, and, count, desc, eq, gte, lt, sql } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { computeBalances, countedSales } from '@/lib/balance'
import Amount from '@/components/Amount'
import { fmtJFa, faNum, daysUntil, gasStatusInfo } from '@butane/shared/format'
import { toJalali, monthRange, monthNames } from '@butane/shared/jalali'
import { ArrowLeft, FileText, Flame, UserPlus } from 'lucide-react'
import LowStock from './LowStock'

export default async function DashboardPage() {
  await requireUser()
  const j = toJalali(new Date())

  const months = Array.from({ length: 6 }, (_, k) => {
    let jm = j.jm - (5 - k), jy = j.jy
    while (jm <= 0) { jm += 12; jy -= 1 }
    return { jy, jm }
  })

  const [activeClients, pending, lowProducts, recentSales, balances, gasByMonth] = await Promise.all([
    db.select({ n: count() }).from(clients).where(eq(clients.active, true)).then((r) => r[0]?.n ?? 0),
    db.query.cheques.findMany({ where: eq(cheques.status, 'PENDING'), with: { client: true }, orderBy: cheques.dueDate }),
    db.query.products.findMany({ where: and(eq(products.active, true), eq(products.isService, false)) }),
    db.query.sales.findMany({ orderBy: desc(sales.date), limit: 8, with: { client: true, cheques: true } }),
    computeBalances(),
    Promise.all(months.map(async ({ jy, jm }) => {
      const { start, end } = monthRange(jy, jm)
      const [r] = await db.select({ kg: sql<number>`coalesce(sum(${sales.gasKg}), 0)`.mapWith(Number) }).from(sales)
        .where(and(eq(sales.type, 'GAS'), countedSales, gte(sales.date, start), lt(sales.date, end)))
      return r?.kg ?? 0
    })),
  ])

  const dueSoon = pending.filter((c) => daysUntil(c.dueDate) <= 15)
  const overdue = dueSoon.filter((c) => daysUntil(c.dueDate) < 0)
  const upcoming = dueSoon.filter((c) => daysUntil(c.dueDate) >= 0)
  const low = lowProducts
    .filter((p) => p.stock <= p.lowStock)
    .sort((a, b) => {
      const aOut = a.stock <= 0
      const bOut = b.stock <= 0
      if (aOut !== bOut) return aOut ? -1 : 1
      return a.stock - b.stock
    })
    .map((p) => ({ id: p.id, name: p.name, stock: p.stock, lowStock: p.lowStock }))
  const debts = [...balances.values()].filter((v) => v > BigInt(0))
  const sum = (xs: bigint[]) => xs.reduce((a, b) => a + b, BigInt(0))

  const gasBars = months.map((m, i) => ({ label: monthNames[m.jm - 1] ?? '', kg: gasByMonth[i] ?? 0 }))
  const maxKg = Math.max(...gasBars.map((b) => b.kg), 1)

  return (
    <div>
      <div className="quick">
        <Link href="/sales" className="quick-item primary">
          <span className="qi-icon"><Flame size={22} aria-hidden="true" /></span>
          <span className="qi-label">فروش گاز</span>
          <ArrowLeft className="qi-go" size={18} aria-hidden="true" />
        </Link>
        <Link href="/factor" className="quick-item">
          <span className="qi-icon"><FileText size={22} aria-hidden="true" /></span>
          <span className="qi-label">فاکتور تجهیزات</span>
          <ArrowLeft className="qi-go" size={18} aria-hidden="true" />
        </Link>
        <Link href="/clients/new" className="quick-item">
          <span className="qi-icon"><UserPlus size={22} aria-hidden="true" /></span>
          <span className="qi-label">مشتری جدید</span>
          <ArrowLeft className="qi-go" size={18} aria-hidden="true" />
        </Link>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="lbl">طلب از مشتری‌ها</div>
          <div className={'val' + (debts.length ? ' bad' : '')}><Amount rial={sum(debts)} /></div>
          <div className="note">{faNum(debts.length)} مشتری بدهکار</div>
        </div>
        <div className="kpi">
          <div className="lbl">چک‌های وصول‌نشده</div>
          <div className="val"><Amount rial={sum(pending.map((c) => c.amount))} /></div>
          <div className="note">{faNum(pending.length)} فقره</div>
        </div>
        <div className="kpi">
          <div className="lbl">سررسید گذشته یا تا ۱۵ روز</div>
          <div className="val"><Amount rial={sum(dueSoon.map((c) => c.amount))} /></div>
          <div className="note">{faNum(dueSoon.length)} فقره</div>
        </div>
        <div className="kpi">
          <div className="lbl">مشتری فعال</div>
          <div className="val">{faNum(activeClients)}</div>
        </div>
      </div>

      {low.length > 0 && <LowStock items={low} />}

      <div className="grid2" style={{ marginBottom: 14 }}>
        <div className="card">
          <div className="rowsplit"><h3>گاز تحویلی، ۶ ماه اخیر</h3><span className="small">کیلوگرم</span></div>
          <div className="bars">
            {gasBars.map((b, i) => (
              <div className={'bar' + (i === gasBars.length - 1 ? ' now' : '')} key={b.label + i}>
                {b.kg > 0 && <b>{faNum(Math.round(b.kg))}</b>}
                <i style={{ height: `${Math.max(2, Math.round((b.kg / maxKg) * 100))}%` }} />
                <span>{b.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="rowsplit"><h3>چک‌های سررسید</h3><Link className="small link" href="/cheques?status=PENDING">همه چک‌های در جریان</Link></div>
          {[...overdue.slice(-3), ...upcoming.slice(0, 5)].map((c) => {
            const d = daysUntil(c.dueDate)
            return (
              <div className="history-item" key={c.id}>
                <div>{c.client.name}<div className="small">{fmtJFa(c.dueDate)}</div></div>
                <div className="end">
                  <Amount rial={c.amount} />
                  <div className={'small' + (d < 0 ? ' bad' : '')}>
                    {d < 0 ? `${faNum(-d)} روز گذشته` : d === 0 ? 'امروز' : `${faNum(d)} روز دیگر`}
                  </div>
                </div>
              </div>
            )
          })}
          {dueSoon.length === 0 && <div className="small">چک معوق یا نزدیک سررسیدی نیست.</div>}
        </div>
      </div>

      <div className="card">
        <div className="rowsplit"><h3>آخرین فروش‌ها</h3><Link className="small link" href="/sales">همه</Link></div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>تاریخ</th><th>مشتری</th><th>شرح</th><th className="num">مبلغ</th><th>وضعیت</th></tr>
            </thead>
            <tbody>
              {recentSales.map((s) => (
                <tr key={s.id}>
                  <td>{fmtJFa(s.date)}</td>
                  <td>{s.client.name}</td>
                  <td className="small">{s.type === 'GAS' ? `گاز ${faNum(s.gasKg || 0)} کیلو` : `فاکتور ${invoiceLabels[s.type]}`}</td>
                  <td className="num"><Amount rial={s.total} /></td>
                  <td>{s.type === 'GAS'
                    ? (() => { const i = gasStatusInfo(s.status); return <span className={`badge ${i.cls}`}>{i.label}</span> })()
                    : s.cheques.length > 0 ? <span className="badge warn">چکی</span> : <span className="badge mut">نقد</span>}</td>
                </tr>
              ))}
              {recentSales.length === 0 && <tr><td colSpan={5} className="empty">هنوز فروشی ثبت نشده.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
