import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import Amount from '@/components/Amount'
import { fmtJFa, faNum, daysUntil, todayJalaliStr } from '@butane/shared/format'
import { setChequeStatus, createChequeAction } from './actions'

export default async function ChequesPage({
  searchParams,
}: {
  searchParams: { status?: string; error?: string }
}) {
  await requireUser()
  const status = searchParams.status || ''

  const [cheques, clients] = await Promise.all([
    prisma.cheque.findMany({ include: { client: true }, orderBy: { dueDate: 'asc' } }),
    prisma.client.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ])

  const pending = cheques.filter((c) => c.status === 'PENDING')
  const cleared = cheques.filter((c) => c.status === 'CLEARED')
  const bounced = cheques.filter((c) => c.status === 'BOUNCED')
  const sumPending = pending.reduce((a, c) => a + Number(c.amount), 0)

  const rows = status === 'PENDING' ? pending : status === 'CLEARED' ? cleared : status === 'BOUNCED' ? bounced : cheques
  const backSuffix = status ? `?status=${status}` : ''

  return (
    <div>
      <div className="toolbar">
        <a className={'btn sm' + (!status ? ' on' : '')} href="/cheques">همه</a>
        <a className={'btn sm' + (status === 'PENDING' ? ' on' : '')} href="/cheques?status=PENDING">در جریان ({faNum(pending.length)})</a>
        <a className={'btn sm' + (status === 'CLEARED' ? ' on' : '')} href="/cheques?status=CLEARED">وصول شد ({faNum(cleared.length)})</a>
        <a className={'btn sm' + (status === 'BOUNCED' ? ' on' : '')} href="/cheques?status=BOUNCED">برگشت خورد ({faNum(bounced.length)})</a>
        <span style={{ flex: 1 }} />
        <span className="small">مجموع در جریان: <Amount rial={sumPending} /></span>
      </div>

      {searchParams.error ? <div className="err">مبلغ یا تاریخ چک معتبر نیست</div> : null}

      <div className="card" style={{ marginBottom: 12 }}>
        <table>
          <thead>
            <tr><th>مشتری</th><th>مبلغ</th><th>سررسید</th><th>وضعیت</th><th>عملیات</th></tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const d = daysUntil(c.dueDate)
              return (
                <tr key={c.id}>
                  <td><b>{c.client.name}</b></td>
                  <td><Amount rial={c.amount} /></td>
                  <td>
                    {fmtJFa(c.dueDate)}
                    <div className="small" style={{ direction: 'ltr', textAlign: 'right' }}>{c.dueDate.toISOString().slice(0, 10)}</div>
                    {c.status === 'PENDING'
                      ? (d >= 0
                        ? <span className="badge warn">{faNum(d)} روز مانده</span>
                        : <span className="badge bad">{faNum(Math.abs(d))} روز گذشته</span>)
                      : null}
                  </td>
                  <td>
                    {c.status === 'PENDING'
                      ? <span className="badge warn">در جریان</span>
                      : c.status === 'CLEARED'
                        ? <span className="badge ok">وصول شد</span>
                        : <span className="badge bad">برگشت خورد</span>}
                  </td>
                  <td>
                    {c.status === 'PENDING' && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <form action={setChequeStatus}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="status" value="CLEARED" />
                          <input type="hidden" name="back" value={`/cheques${backSuffix}`} />
                          <button className="btn sm">وصول شد</button>
                        </form>
                        <form action={setChequeStatus}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="status" value="BOUNCED" />
                          <input type="hidden" name="back" value={`/cheques${backSuffix}`} />
                          <button className="btn sm danger">برگشت خورد</button>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 && (
              <tr><td colSpan={5} className="small">چکی ثبت نشده است</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <details className="acc">
        <summary>ثبت چک مستقل (بدون فاکتور)</summary>
        <form action={createChequeAction}>
          <div className="cols">
            <div className="field">
              <label>مشتری</label>
              <select name="clientId" required>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>مبلغ (ریال)</label>
              <input className="input" name="amount" required style={{ direction: 'ltr', textAlign: 'left' }} />
            </div>
          </div>
          <div className="cols">
            <div className="field">
              <label>سررسید (شمسی)</label>
              <input className="input" name="due" defaultValue={todayJalaliStr()} required style={{ direction: 'ltr', textAlign: 'left' }} />
            </div>
            <div className="field">
              <label>توضیحات</label>
              <input className="input" name="note" />
            </div>
          </div>
          <button className="btn primary sm">ثبت چک</button>
        </form>
      </details>
    </div>
  )
}
