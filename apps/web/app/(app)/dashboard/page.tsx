import Link from 'next/link'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { computeBalances } from '@/lib/balance'
import Amount from '@/components/Amount'
import { fmtJFa, faNum, daysUntil, gasStatusInfo } from '@butane/shared/format'
import { toJalali, monthRange, monthNames } from '@butane/shared/jalali'

export default async function DashboardPage() {
  await requireUser()
  const now = new Date()

  const [activeClients, pending, lowProducts, recentSales, balances] = await Promise.all([
    prisma.client.count({ where: { active: true } }),
    prisma.cheque.findMany({ where: { status: 'PENDING' }, include: { client: true }, orderBy: { dueDate: 'asc' } }),
    prisma.product.findMany({ where: { active: true, isService: false } }),
    prisma.sale.findMany({ orderBy: { date: 'desc' }, take: 6, include: { client: true, cheques: true } }),
    computeBalances(),
  ])

  const dueSoon = pending.filter((c) => { const d = daysUntil(c.dueDate); return d >= 0 && d <= 15 })
  const low = lowProducts.filter((p) => p.stock <= p.lowStock)
  const debtors = [...balances.entries()].filter(([, v]) => v > 0)

  // نمودار فروش گاز ۶ ماه اخیر (کیلوگرم)
  const j = toJalali(now)
  const gasBars: { label: string; kg: number }[] = []
  for (let i = 5; i >= 0; i--) {
    let jm = j.jm - i, jy = j.jy
    while (jm <= 0) { jm += 12; jy -= 1 }
    const { start, end } = monthRange(jy, jm)
    const agg = await prisma.sale.aggregate({ _sum: { gasKg: true }, where: { type: 'GAS', date: { gte: start, lt: end } } })
    gasBars.push({ label: monthNames[jm - 1] ?? '', kg: agg._sum.gasKg || 0 })
  }
  const maxKg = Math.max(...gasBars.map((b) => b.kg), 1)

  return (
    <div>
      <div className="grid4" style={{ marginBottom: 12 }}>
        <div className="card stat a"><div className="lbl">مشتری‌های فعال</div><div className="val">{faNum(activeClients)}</div><div className="delta">کل مشتری‌های ثبت‌شده</div></div>
        <div className="card stat b"><div className="lbl">چک‌های در جریان</div><div className="val">{faNum(pending.length)} فقره</div><div className="delta">در انتظار وصول</div></div>
        <div className="card stat c"><div className="lbl">سررسید تا ۱۵ روز آینده</div><div className="val">{faNum(dueSoon.length)} فقره</div><div className="delta">نیاز به پیگیری</div></div>
        <div className="card stat d"><div className="lbl">مشتریان بدهکار</div><div className="val">{faNum(debtors.length)} نفر</div><div className="delta">مانده حساب مثبت</div></div>
      </div>

      <div className="toolbar" style={{ marginBottom: 14 }}>
        <Link className="btn primary" href="/sales">+ ثبت فروش گاز</Link>
        <Link className="btn" href="/factor">+ ثبت فروش مخزن / تجهیزات (فاکتور)</Link>
        <Link className="btn ghost" href="/clients/new">+ مشتری جدید</Link>
      </div>

      <div className="grid2">
        <div className="card">
          <div className="rowsplit"><h3>فروش گاز ۶ ماه اخیر</h3><span className="small">کیلوگرم</span></div>
          <div className="bars">
            {gasBars.map((b, i) => (
              <div className={'bar' + (i === gasBars.length - 1 ? ' g' : '')} key={b.label + i}>
                <i style={{ height: `${Math.max(4, Math.round((b.kg / maxKg) * 100))}%` }} />
                <span>{b.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>چک‌های نزدیک سررسید</h3>
          {dueSoon.slice(0, 3).map((c) => (
            <div className="history-item" key={c.id}>
              <div><b>{c.client.name}</b><div className="small">سررسید {fmtJFa(c.dueDate)} — {daysUntil(c.dueDate) >= 0 ? `${faNum(daysUntil(c.dueDate))} روز مانده` : 'گذشته'}</div></div>
              <div style={{ textAlign: 'left' }}><Amount rial={c.amount} /><br /><span className="badge warn">در جریان</span></div>
            </div>
          ))}
          {dueSoon.length === 0 && <div className="small">چکی در ۱۵ روز آینده سررسید نمی‌شود</div>}
          <Link className="btn ghost sm" style={{ width: '100%', justifyContent: 'center', marginTop: 10 }} href="/cheques">مشاهده همه چک‌ها</Link>
        </div>
      </div>

      {low.length > 0 && (
        <div className="hint" style={{ marginTop: 12 }}>
          موجودی کم: {low.map((p) => `${p.name} (${faNum(p.stock)})`).join(' · ')} — از تب «مخازن و انبار» رسید ورود ثبت کنید
        </div>
      )}

      <div className="card" style={{ marginTop: 12 }}>
        <h3>آخرین فروش‌ها</h3>
        <table>
          <thead>
            <tr><th>تاریخ</th><th>مشتری</th><th>نوع</th><th>جزئیات</th><th>مبلغ</th><th>پرداخت</th></tr>
          </thead>
          <tbody>
            {recentSales.map((s) => (
              <tr key={s.id}>
                <td>{fmtJFa(s.date)}</td>
                <td>{s.client.name}</td>
                <td>{s.type === 'GAS' ? 'گاز' : 'تجهیزات'}</td>
                <td className="small">{s.type === 'GAS' ? `${faNum(s.gasKg || 0)} کیلو × ${faNum(Number(s.gasRate || 0))}` : 'فاکتور'}</td>
                <td><Amount rial={s.total} /></td>
                <td>{s.type === 'GAS'
                  ? (() => { const i = gasStatusInfo(s.status); return <span className={`badge ${i.cls}`}>{i.label}</span> })()
                  : s.cheques.length > 0 ? <span className="badge warn">چک</span> : <span className="badge ok">نقدی</span>}</td>
              </tr>
            ))}
            {recentSales.length === 0 && <tr><td colSpan={6} className="small">هنوز فروشی ثبت نشده است</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
