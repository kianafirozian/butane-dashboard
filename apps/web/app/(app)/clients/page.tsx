import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { computeBalances } from '@/lib/balance'
import Amount from '@/components/Amount'
import RowLink from '@/components/RowLink'
import { faNum } from '@butane/shared/format'

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: { q?: string; region?: string; model?: string; bal?: string }
}) {
  await requireUser()
  const q = (searchParams.q || '').trim()
  const region = searchParams.region || ''
  const model = searchParams.model || ''
  const balFilter = searchParams.bal || ''

  const [tankModels, allRegions, balances, pendingCheq] = await Promise.all([
    prisma.tankModel.findMany({ orderBy: { id: 'asc' } }),
    prisma.client.findMany({ select: { region: true }, distinct: ['region'] }),
    computeBalances(),
    prisma.cheque.groupBy({ by: ['clientId'], where: { status: 'PENDING' }, _count: { _all: true } }),
  ])

  const where: Record<string, unknown> = { active: true }
  if (q) where.OR = [{ name: { contains: q } }, { phone: { contains: q } }]
  if (region) where.region = region
  if (model) where.tankModelId = Number(model)

  const clients = await prisma.client.findMany({
    where,
    include: { tankModel: true },
    orderBy: { name: 'asc' },
    take: 100,
  })

  const pendingMap = new Map(pendingCheq.map((p) => [p.clientId, p._count._all]))
  const statusOf = (id: number): 'debt' | 'pending' | 'ok' => {
    if ((balances.get(id) || 0) > 0) return 'debt'
    if ((pendingMap.get(id) || 0) > 0) return 'pending'
    return 'ok'
  }
  const counts = { debt: 0, pending: 0, ok: 0 }
  for (const c of clients) counts[statusOf(c.id)]++

  const shown = balFilter && ['debt', 'pending', 'ok'].includes(balFilter)
    ? clients.filter((c) => statusOf(c.id) === balFilter)
    : clients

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
        <input className="input" name="q" defaultValue={q} placeholder="جستجوی نام یا شماره تلفن..." />
        <select name="region" defaultValue={region}>
          <option value="">همه مناطق</option>
          {allRegions.filter((r) => r.region).map((r) => (
            <option key={r.region} value={r.region as string}>{r.region}</option>
          ))}
        </select>
        <select name="model" defaultValue={model}>
          <option value="">همه مدل‌های مخزن</option>
          {tankModels.map((m) => <option key={m.id} value={m.id}>{m.name}{m.brand ? ` — ${m.brand}` : ''}</option>)}
        </select>
        <button className="btn" type="submit">فیلتر</button>
        <a className="btn primary" href="/clients/new">+ مشتری جدید</a>
      </form>

      <div className="toolbar">
        <a className={'btn sm' + (balFilter === '' ? ' on' : '')} href={link('')}>همه ({faNum(clients.length)})</a>
        <a className={'btn sm' + (balFilter === 'debt' ? ' on' : '')} href={link('debt')}>بدهکار ({faNum(counts.debt)})</a>
        <a className={'btn sm' + (balFilter === 'pending' ? ' on' : '')} href={link('pending')}>چک در جریان ({faNum(counts.pending)})</a>
        <a className={'btn sm' + (balFilter === 'ok' ? ' on' : '')} href={link('ok')}>تسویه ({faNum(counts.ok)})</a>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr><th>مشتری</th><th>تلفن</th><th>منطقه</th><th>مخزن</th><th>وضعیت حساب</th></tr>
          </thead>
          <tbody>
            {shown.map((c) => {
              const st = statusOf(c.id)
              const bal = balances.get(c.id) || 0
              const pending = pendingMap.get(c.id) || 0
              return (
                <RowLink key={c.id} href={`/clients/${c.id}`}>
                  <td><b>{c.name}</b></td>
                  <td style={{ direction: 'ltr', textAlign: 'right' }}>{c.phone}</td>
                  <td>{c.region || '—'}</td>
                  <td className="small">{c.tankModel ? `${c.tankModel.name}${c.tankModel.brand ? ` — ${c.tankModel.brand}` : ''}` : '—'}</td>
                  <td>
                    {st === 'debt' ? <span className="badge bad">بدهکار <Amount rial={bal} /></span>
                      : st === 'pending' ? <span className="badge warn">چک در جریان ({faNum(pending)})</span>
                      : <span className="badge ok">تسویه شده</span>}
                  </td>
                </RowLink>
              )
            })}
            {shown.length === 0 && <tr><td colSpan={5} className="small">مشتری‌ای یافت نشد</td></tr>}
          </tbody>
        </table>
        <div className="small" style={{ marginTop: 10 }}>وضعیت = جمع فروش منهای پرداخت‌ها و چک‌های وصولی · برای دیدن تاریخچه روی هر مشتری بزنید</div>
      </div>
    </div>
  )
}
