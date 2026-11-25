import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { computeBalances } from '@/lib/balance'
import Amount from '@/components/Amount'
import { faNum, faDigits } from '@butane/shared/format'
import { toJalali, monthRange, monthNames } from '@butane/shared/jalali'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export default async function IncomePage({
  searchParams,
}: {
  searchParams: { y?: string; m?: string }
}) {
  await requireUser()

  const j = toJalali(new Date())
  const jy = Number(searchParams.y) || j.jy
  const jm = clamp(Number(searchParams.m) || j.jm, 1, 12)
  const { start, end } = monthRange(jy, jm)

  const [salesInRange, cashAgg, cheqAgg, balances, products, categories] = await Promise.all([
    prisma.sale.findMany({
      where: { date: { gte: start, lt: end } },
      include: { client: true, items: true },
    }),
    prisma.payment.aggregate({
      where: { method: 'CASH', date: { gte: start, lt: end } },
      _sum: { amount: true },
    }),
    prisma.cheque.aggregate({
      where: { dueDate: { gte: start, lt: end } },
      _sum: { amount: true },
      _count: true,
    }),
    computeBalances(),
    prisma.product.findMany({ select: { id: true, categoryId: true } }),
    prisma.category.findMany({ select: { id: true, name: true } }),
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

  const cashSum = Number(cashAgg._sum.amount || 0)
  const cheqSum = Number(cheqAgg._sum.amount || 0)
  const cheqCount = cheqAgg._count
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
      <div className="hint">درآمد در هیچ صفحه‌ی دیگری نمایش داده نمی‌شود — فقط همین تب</div>

      <div className="rowsplit" style={{ marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>گزارش {monthNames[jm - 1]} {faDigits(String(jy))}</h3>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <a className="btn sm" href={`/income?y=${prevY}&m=${prevM}`}>ماه قبل</a>
          <a className="btn sm" href={`/income?y=${nextY}&m=${nextM}`}>ماه بعد</a>
          <a className={'btn sm' + (jy === j.jy && jm === j.jm ? ' on' : '')} href={`/income?y=${j.jy}&m=${j.jm}`}>ماه جاری</a>
        </div>
      </div>

      <div className="grid4" style={{ marginBottom: 12 }}>
        <div className="card stat a">
          <div className="lbl">درآمد کل ماه</div>
          <div className="val"><Amount rial={totalIncome} /></div>
          <div className="delta">{faNum(salesInRange.length)} فروش در این ماه</div>
        </div>
        <div className="card stat b">
          <div className="lbl">نقدی دریافتی</div>
          <div className="val"><Amount rial={cashSum} /></div>
          <div className="delta">گاز + فروش نقدی</div>
        </div>
        <div className="card stat c">
          <div className="lbl">چک‌های سررسید این ماه</div>
          <div className="val"><Amount rial={cheqSum} /></div>
          <div className="delta">{faNum(cheqCount)} فقره</div>
        </div>
        <div className="card stat d">
          <div className="lbl">مانده مطالبات (کل)</div>
          <div className="val"><Amount rial={totalDebt} /></div>
          <div className="delta">چک‌های در جریان + داین</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <h3>ترکیب درآمد</h3>
        {totalIncome === 0 ? (
          <div className="small">در این ماه فروشی ثبت نشده است</div>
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

      <div className="card">
        <h3>فروش به تفکیک مشتری (۱۰ مشتری برتر)</h3>
        <table>
          <thead>
            <tr><th>مشتری</th><th>گاز</th><th>تجهیزات</th><th>جمع ماه</th></tr>
          </thead>
          <tbody>
            {clientRows.map((c, i) => (
              <tr key={i}>
                <td><b>{c.name}</b></td>
                <td>{c.gasKg > 0 ? `${faNum(c.gasKg)} کیلو` : '—'}</td>
                <td><Amount rial={c.product} /></td>
                <td><Amount rial={c.total} /></td>
              </tr>
            ))}
            {clientRows.length === 0 && <tr><td colSpan={4} className="small">در این ماه فروشی ثبت نشده است</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
