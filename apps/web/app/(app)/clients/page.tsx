import { db, clients, cheques, tankModels as tTankModels, and, asc, count, eq, isNotNull, like, or, sql } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { computeBalances } from '@/lib/balance'
import Amount from '@/components/Amount'
import RowLink from '@/components/RowLink'
import { enDigits, faNum, normalizeFa } from '@butane/shared/format'
import { tankLabel } from '@/lib/labels'
import Link from 'next/link'
import { UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; region?: string; model?: string; bal?: string }>
}) {
  const sp = await searchParams
  await requireUser()
  const q = enDigits(normalizeFa(sp.q))
  const region = sp.region || ''
  const model = sp.model || ''
  const balFilter = sp.bal || ''

  const [tankModels, allRegions, balances, pendingCheq] = await Promise.all([
    db.query.tankModels.findMany({ orderBy: asc(tTankModels.id) }),
    db.selectDistinct({ region: clients.region }).from(clients)
      .where(and(eq(clients.active, true), isNotNull(clients.region))).orderBy(asc(clients.region)),
    computeBalances(),
    db.select({ clientId: cheques.clientId, n: count() }).from(cheques).where(eq(cheques.status, 'PENDING')).groupBy(cheques.clientId),
  ])

  const list = await db.query.clients.findMany({
    where: and(
      eq(clients.active, true),
      // Older rows may hold Arabic yeh/kaf; compare on the Persian form.
      q ? or(
        like(sql`replace(replace(${clients.name}, 'ي', 'ی'), 'ك', 'ک')`, `%${q}%`),
        like(clients.phone, `%${q}%`),
        like(clients.phone2, `%${q}%`),
      ) : undefined,
      region ? eq(clients.region, region) : undefined,
      model ? eq(clients.tankModelId, Number(model)) : undefined,
    ),
    with: { tankModel: true },
    orderBy: asc(clients.name),
  })

  const pendingMap = new Map(pendingCheq.map((p) => [p.clientId, p.n]))
  const statusOf = (id: number): 'debt' | 'pending' | 'ok' => {
    if ((balances.get(id) || BigInt(0)) > BigInt(0)) return 'debt'
    if ((pendingMap.get(id) || 0) > 0) return 'pending'
    return 'ok'
  }
  const counts = { debt: 0, pending: 0, ok: 0 }
  for (const c of list) counts[statusOf(c.id)]++

  const shown = balFilter && ['debt', 'pending', 'ok'].includes(balFilter)
    ? list.filter((c) => statusOf(c.id) === balFilter)
    : list

  const link = (b: string) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (region) p.set('region', region)
    if (model) p.set('model', model)
    if (b) p.set('bal', b)
    const qs = p.toString()
    return `/clients${qs ? `?${qs}` : ''}`
  }

  return (
    <div>
      <form className="toolbar" method="get">
        <input className="input" name="q" defaultValue={q} placeholder="نام یا تلفن" />
        <select name="region" defaultValue={region}>
          <option value="">همه مناطق</option>
          {allRegions.filter((r) => r.region).map((r) => (
            <option key={r.region} value={r.region as string}>{r.region}</option>
          ))}
        </select>
        <select name="model" defaultValue={model}>
          <option value="">همه مدل‌های مخزن</option>
          {tankModels.map((m) => <option key={m.id} value={m.id}>{tankLabel(m)}</option>)}
        </select>
        <Button type="submit" variant="secondary" size="md">فیلتر</Button>
        <Button asChild variant="outline" size="md"><Link href="/clients/new"><UserPlus />مشتری جدید</Link></Button>
      </form>

      <nav className="filters">
        <a className={balFilter === '' ? 'on' : ''} href={link('')}>همه {faNum(list.length)}</a>
        <a className={balFilter === 'debt' ? 'on' : ''} href={link('debt')}>بدهکار {faNum(counts.debt)}</a>
        <a className={balFilter === 'pending' ? 'on' : ''} href={link('pending')}>چک در جریان {faNum(counts.pending)}</a>
        <a className={balFilter === 'ok' ? 'on' : ''} href={link('ok')}>تسویه {faNum(counts.ok)}</a>
      </nav>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr><th>مشتری</th><th>تلفن</th><th>منطقه</th><th>مخزن</th><th>حساب</th></tr>
          </thead>
          <tbody>
            {shown.map((c) => {
              const st = statusOf(c.id)
              const bal = balances.get(c.id) || BigInt(0)
              const pending = pendingMap.get(c.id) || 0
              return (
                <RowLink key={c.id} href={`/clients/${c.id}`}>
                  <td><Link href={`/clients/${c.id}`}><b>{c.name}</b></Link></td>
                  <td><span dir="ltr">{c.phone}</span></td>
                  <td>{c.region || '—'}</td>
                  <td className="small">{tankLabel(c.tankModel) || '—'}</td>
                  <td>
                    {st === 'debt' ? <span className="badge bad">بدهکار <Amount rial={bal} /></span>
                      : st === 'pending' ? <span className="badge warn">{faNum(pending)} چک در جریان</span>
                      : <span className="small">تسویه</span>}
                  </td>
                </RowLink>
              )
            })}
            {shown.length === 0 && <tr><td colSpan={5} className="empty">مشتری‌ای پیدا نشد.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
