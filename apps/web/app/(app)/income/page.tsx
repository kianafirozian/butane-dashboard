import { db, sales as tSales, payments as tPayments, cheques as tCheques, products as tProducts, categories as tCategories, and, count, eq, gte, lt, ne, sql } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { computeBalances, countedSales } from '@/lib/balance'
import Amount from '@/components/Amount'
import { faNum, faDigits } from '@butane/shared/format'
import { toJalali, monthRange, monthNames } from '@butane/shared/jalali'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export default async function IncomePage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; m?: string }>
}) {
  const sp = await searchParams
  await requireUser()

  const j = toJalali(new Date())
  const jy = Number(sp.y) || j.jy
  const jm = clamp(Number(sp.m) || j.jm, 1, 12)
  const { start, end } = monthRange(jy, jm)

  const [salesInRange, cashAgg, cheqAgg, balances, products, categories] = await Promise.all([
    db.query.sales.findMany({
      where: and(countedSales, gte(tSales.date, start), lt(tSales.date, end)),
      with: { client: true, items: true },
    }),
    db.select({ amount: sql<number>`coalesce(sum(${tPayments.amount}), 0)`.mapWith(Number) }).from(tPayments)
      .where(and(eq(tPayments.method, 'CASH'), gte(tPayments.date, start), lt(tPayments.date, end))).then((r) => r[0]),
    db.select({ amount: sql<number>`coalesce(sum(${tCheques.amount}), 0)`.mapWith(Number), n: count() }).from(tCheques)
      .where(and(ne(tCheques.status, 'BOUNCED'), gte(tCheques.dueDate, start), lt(tCheques.dueDate, end))).then((r) => r[0]),
    computeBalances(),
    db.select({ id: tProducts.id, categoryId: tProducts.categoryId }).from(tProducts),
    db.select({ id: tCategories.id, name: tCategories.name }).from(tCategories),
  ])

  const catNameById = new Map(categories.map((c) => [c.id, c.name]))
  const productCat = new Map(products.map((p) => [p.id, catNameById.get(p.categoryId) || 'سایر']))

  const byCat: Record<string, number> = { 'مخازن': 0, 'پکیج': 0, 'لوازم': 0 }
  let gasTotal = 0
  let otherTotal = 0

  for (const s of salesInRange) {
    if (s.type === 'GAS') {
      gasTotal += Number(s.total)
      continue
    }
    for (const it of s.items) {
      const cat = it.productId ? productCat.get(it.productId) || 'سایر' : 'سایر'
      const v = Number(it.lineTotal)
      if (cat in byCat) byCat[cat] = (byCat[cat] || 0) + v
      else otherTotal += v
    }
  }

  const segments = [
    { key: 'gas', label: 'گاز', color: 'var(--chart-1)', value: gasTotal },
    { key: 'tank', label: 'مخازن', color: 'var(--chart-2)', value: byCat['مخازن'] || 0 },
    { key: 'package', label: 'پکیج', color: 'var(--chart-3)', value: byCat['پکیج'] || 0 },
    { key: 'parts', label: 'لوازم', color: 'var(--chart-4)', value: byCat['لوازم'] || 0 },
    { key: 'other', label: 'سایر', color: 'var(--chart-6)', value: otherTotal },
  ].filter((s) => s.value > 0)

  const totalIncome = segments.reduce((a, s) => a + s.value, 0)

  const cashSum = cashAgg?.amount ?? 0
  const cheqSum = cheqAgg?.amount ?? 0
  const cheqCount = cheqAgg?.n ?? 0
  const totalDebt = Array.from(balances.values()).filter((v) => v > 0).reduce((a, b) => a + b, 0)

  type ClientRow = { name: string; gasKg: number; product: number; total: number }
  const clientMap = new Map<number, ClientRow>()
  for (const s of salesInRange) {
    const cur = clientMap.get(s.clientId) || { name: s.client.name, gasKg: 0, product: 0, total: 0 }
    if (s.type === 'GAS') cur.gasKg += s.gasKg || 0
    else cur.product += Number(s.total)
    cur.total += Number(s.total)
    clientMap.set(s.clientId, cur)
  }
  const clientRows = Array.from(clientMap.values()).sort((a, b) => b.total - a.total).slice(0, 10)

  const prevM = jm === 1 ? 12 : jm - 1
  const prevY = jm === 1 ? jy - 1 : jy
  const nextM = jm === 12 ? 1 : jm + 1
  const nextY = jm === 12 ? jy + 1 : jy

  return (
    <div>
      <div className="rowsplit">
        <h3 style={{ fontSize: 17 }}>{monthNames[jm - 1]} {faDigits(String(jy))}</h3>
        <div className="row-actions">
          <Button asChild variant="secondary" size="md"><Link href={`/income?y=${prevY}&m=${prevM}`} aria-label="ماه قبل">→</Link></Button>
          {!(jy === j.jy && jm === j.jm) && <Button asChild variant="secondary" size="md"><Link href={`/income?y=${j.jy}&m=${j.jm}`}>ماه جاری</Link></Button>}
          <Button asChild variant="secondary" size="md"><Link href={`/income?y=${nextY}&m=${nextM}`} aria-label="ماه بعد">←</Link></Button>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="lbl">فروش ماه</div>
          <div className="val"><Amount rial={totalIncome} /></div>
          <div className="note">{faNum(salesInRange.length)} فروش</div>
        </div>
        <div className="kpi">
          <div className="lbl">نقد دریافتی</div>
          <div className="val"><Amount rial={cashSum} /></div>
        </div>
        <div className="kpi">
          <div className="lbl">چک با سررسید این ماه (بدون برگشتی)</div>
          <div className="val"><Amount rial={cheqSum} /></div>
          <div className="note">{faNum(cheqCount)} فقره</div>
        </div>
        <div className="kpi">
          <div className="lbl">طلب کل از مشتری‌ها</div>
          <div className="val"><Amount rial={totalDebt} /></div>
          <div className="note">تا امروز، همه ماه‌ها</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>فروش به تفکیک کالا</h3>
        {totalIncome === 0 ? (
          <div className="small">این ماه فروشی ثبت نشده.</div>
        ) : (
          <>
            <div className="stack">
              {segments.map((s) => (
                <i key={s.key} style={{ width: `${(s.value / totalIncome) * 100}%`, background: s.color }} />
              ))}
            </div>
            <div className="legend">
              {segments.map((s) => (
                <span key={s.key}><i style={{ background: s.color }} />{s.label} <Amount rial={s.value} /></span>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="card table-wrap">
        <h3>ده مشتری اول</h3>
        <table>
          <thead>
            <tr><th>مشتری</th><th className="num">گاز، کیلو</th><th className="num">تجهیزات</th><th className="num">جمع</th></tr>
          </thead>
          <tbody>
            {clientRows.map((c, i) => (
              <tr key={i}>
                <td>{c.name}</td>
                <td className="num">{c.gasKg > 0 ? faNum(c.gasKg) : ''}</td>
                <td className="num">{c.product > 0 ? <Amount rial={c.product} /> : ''}</td>
                <td className="num"><Amount rial={c.total} /></td>
              </tr>
            ))}
            {clientRows.length === 0 && <tr><td colSpan={4} className="empty">این ماه فروشی ثبت نشده.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
