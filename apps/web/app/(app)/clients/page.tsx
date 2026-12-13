import { db, clients, cheques, tankModels as tTankModels, and, asc, count, eq, isNotNull, like, or, sql } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { computeBalances } from '@/lib/balance'
import Amount from '@/components/Amount'
import RowLink from '@/components/RowLink'
import { enDigits, faNum, normalizeFa } from '@butane/shared/format'
import { tankLabel } from '@/lib/labels'
import Link from 'next/link'
import { Phone, UserPlus } from 'lucide-react'
import AutoSubmitSelect from '@/components/AutoSubmitSelect'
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

  const balOf = (id: number) => balances.get(id) || BigInt(0)
  const shown = balFilter && ['debt', 'pending', 'ok'].includes(balFilter)
    ? list.filter((c) => statusOf(c.id) === balFilter)
    : list
  // Debtors list: the largest debt first, since that is who to call.
  if (balFilter === 'debt') shown.sort((a, b) => (balOf(b.id) > balOf(a.id) ? 1 : balOf(b.id) < balOf(a.id) ? -1 : 0))

  const account = (id: number) => {
    const st = statusOf(id)
    const bal = balOf(id)
    if (st === 'debt') return <span className="badge bad">بدهکار <Amount rial={bal} /></span>
    if (st === 'pending') return <span className="badge warn">{faNum(pendingMap.get(id) || 0)} چک در جریان</span>
    if (bal < BigInt(0)) return <span className="badge ok">بستانکار <Amount rial={-bal} /></span>
    return <span className="small">تسویه</span>
  }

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
        <input className="input" name="q" type="search" defaultValue={q} placeholder="نام یا تلفن" aria-label="جستجوی نام یا تلفن" />
        <AutoSubmitSelect name="region" defaultValue={region} aria-label="منطقه">
          <option value="">همه مناطق</option>
          {allRegions.filter((r) => r.region).map((r) => (
            <option key={r.region} value={r.region as string}>{r.region}</option>
          ))}
        </AutoSubmitSelect>
        <AutoSubmitSelect name="model" defaultValue={model} aria-label="مدل مخزن">
          <option value="">همه مدل‌های مخزن</option>
          {tankModels.map((m) => <option key={m.id} value={m.id}>{tankLabel(m)}</option>)}
        </AutoSubmitSelect>
        {balFilter ? <input type="hidden" name="bal" value={balFilter} /> : null}
        <Button type="submit" variant="secondary" size="md">جستجو</Button>
        <Button asChild variant="outline" size="md"><Link href="/clients/new"><UserPlus />مشتری جدید</Link></Button>
      </form>

      <nav className="filters">
        <a className={balFilter === '' ? 'on' : ''} href={link('')}>همه {faNum(list.length)}</a>
        <a className={balFilter === 'debt' ? 'on' : ''} href={link('debt')}>بدهکار {faNum(counts.debt)}</a>
        <a className={balFilter === 'pending' ? 'on' : ''} href={link('pending')}>چک در جریان {faNum(counts.pending)}</a>
        <a className={balFilter === 'ok' ? 'on' : ''} href={link('ok')}>تسویه {faNum(counts.ok)}</a>
      </nav>

      <ul className="card client-cards">
        {shown.map((c) => (
          <li key={c.id}>
            <Link href={`/clients/${c.id}`} className="cc-main">
              <span className="cc-who">
                <b>{c.name}</b>
                <span className="small">{[c.region, tankLabel(c.tankModel)].filter(Boolean).join('، ') || c.phone}</span>
              </span>
              <span className="cc-bal">{account(c.id)}</span>
            </Link>
            <Button asChild variant="outline" size="icon" aria-label={`تماس با ${c.name}`}>
              <a href={`tel:${c.phone}`}><Phone aria-hidden="true" /></a>
            </Button>
          </li>
        ))}
        {shown.length === 0 && <li className="empty small">مشتری‌ای پیدا نشد.</li>}
      </ul>

      <div className="card table-wrap client-table">
        <table>
          <thead>
            <tr><th>مشتری</th><th>تلفن</th><th>منطقه</th><th>مخزن</th><th>حساب</th></tr>
          </thead>
          <tbody>
            {shown.map((c) => {
              return (
                <RowLink key={c.id} href={`/clients/${c.id}`}>
                  <td><Link href={`/clients/${c.id}`}><b>{c.name}</b></Link></td>
                  <td><span dir="ltr">{c.phone}</span></td>
                  <td>{c.region || '—'}</td>
                  <td className="small">{tankLabel(c.tankModel) || '—'}</td>
                  <td>{account(c.id)}</td>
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
