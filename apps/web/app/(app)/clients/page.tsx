import { db, clients, cheques, tankModels as tTankModels, and, asc, count, eq, isNotNull, like, or, sql } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { computeBalances } from '@/lib/balance'
import Amount from '@/components/Amount'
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
  await requireUser()
  const sp = await searchParams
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
  // none: no previous balance chosen and nothing recorded, so no badge at all.
  const statusOf = (id: number): 'debt' | 'pending' | 'ok' | 'none' => {
    if ((balances.get(id) || BigInt(0)) > BigInt(0)) return 'debt'
    if ((pendingMap.get(id) || 0) > 0) return 'pending'
    return balances.has(id) ? 'ok' : 'none'
  }
  const counts = { debt: 0, pending: 0, ok: 0, none: 0 }
  for (const c of list) counts[statusOf(c.id)]++

  const balOf = (id: number) => balances.get(id) || BigInt(0)
  const debtSum = list.reduce((a, c) => (balOf(c.id) > BigInt(0) ? a + balOf(c.id) : a), BigInt(0))
  const shown = balFilter && ['debt', 'pending', 'ok'].includes(balFilter)
    ? list.filter((c) => statusOf(c.id) === balFilter)
    : list
  // Debtors list: the largest debt first, since that is who to call.
  if (balFilter === 'debt') shown.sort((a, b) => (balOf(b.id) > balOf(a.id) ? 1 : balOf(b.id) < balOf(a.id) ? -1 : 0))

  const account = (id: number) => {
    const st = statusOf(id)
    const bal = balOf(id)
    if (st === 'debt') return <span className="badge bad">بدهکار <Amount rial={bal} withUnit /></span>
    if (st === 'pending') return <span className="badge warn">{faNum(pendingMap.get(id) || 0)} چک در جریان</span>
    if (st === 'none') return null
    if (bal < BigInt(0)) return <span className="badge ok">بستانکار <Amount rial={-bal} withUnit /></span>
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

      <nav className="kpis kpi-filters" aria-label="وضعیت حساب">
        <a className={'kpi' + (balFilter === '' ? ' on' : '')} href={link('')}>
          <div className="lbl">همه مشتری‌ها</div>
          <div className="val">{faNum(list.length)}</div>
        </a>
        <a className={'kpi' + (balFilter === 'debt' ? ' on' : '')} href={link('debt')}>
          <div className="lbl">بدهکار</div>
          <div className={'val' + (counts.debt ? ' bad' : '')}><Amount rial={debtSum} withUnit /></div>
          <div className="note">{faNum(counts.debt)} مشتری</div>
        </a>
        <a className={'kpi' + (balFilter === 'pending' ? ' on' : '')} href={link('pending')}>
          <div className="lbl">چک در جریان</div>
          <div className="val">{faNum(counts.pending)}</div>
        </a>
        <a className={'kpi' + (balFilter === 'ok' ? ' on' : '')} href={link('ok')}>
          <div className="lbl">تسویه</div>
          <div className="val">{faNum(counts.ok)}</div>
        </a>
      </nav>

      <ul className="client-tiles">
        {shown.map((c) => {
          const phone = c.phone || c.phone2
          return (
            <li key={c.id} className="quick-item client-tile">
              <Link href={`/clients/${c.id}`} className="ct-main">
                <span className="qi-icon" aria-hidden="true">{c.name.trim().charAt(0)}</span>
                <span className="ct-who">
                  <span className="ct-name">
                    <b>{c.name}</b>
                    {phone ? (
                      <a className="ct-call" href={`tel:${phone}`} aria-label={`تماس با ${c.name}`} title={phone}>
                        <Phone size={14} aria-hidden="true" />
                      </a>
                    ) : null}
                    {account(c.id)}
                  </span>
                  <span className="ct-sub">
                    <span className="ct-meta">{[c.region, tankLabel(c.tankModel)].filter(Boolean).join('، ') || c.address}</span>
                    {phone ? <span dir="ltr">{phone}</span> : null}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
        {shown.length === 0 && <li className="card empty small">مشتری‌ای پیدا نشد.</li>}
      </ul>
    </div>
  )
}
