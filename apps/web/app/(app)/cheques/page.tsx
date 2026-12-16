import { db, cheques as tCheques, clients as tClients, asc, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import Amount from '@/components/Amount'
import AmountInput from '@/components/AmountInput'
import { fmtJFa, faNum, daysUntil, todayJalaliStr } from '@butane/shared/format'
import { setChequeStatus, createChequeAction } from './actions'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import SubmitButton from '@/components/SubmitButton'
import ActionForm from '@/components/ActionForm'

export default async function ChequesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; error?: string }>
}) {
  const sp = await searchParams
  await requireUser()
  const status = sp.status || ''

  const [cheques, clients] = await Promise.all([
    db.query.cheques.findMany({ with: { client: true }, orderBy: asc(tCheques.dueDate) }),
    db.select({ id: tClients.id, name: tClients.name }).from(tClients).where(eq(tClients.active, true)).orderBy(asc(tClients.name)),
  ])

  const pending = cheques.filter((c) => c.status === 'PENDING')
  const cleared = cheques.filter((c) => c.status === 'CLEARED')
  const bounced = cheques.filter((c) => c.status === 'BOUNCED')
  const sumPending = pending.reduce((a, c) => a + c.amount, BigInt(0))

  const rows = status === 'PENDING' ? pending : status === 'CLEARED' ? cleared : status === 'BOUNCED' ? bounced : cheques
  const backSuffix = status ? `?status=${status}` : ''

  return (
    <div>
      <nav className="filters">
        <a className={!status ? 'on' : ''} href="/cheques">همه</a>
        <a className={status === 'PENDING' ? 'on' : ''} href="/cheques?status=PENDING">در جریان {faNum(pending.length)}</a>
        <a className={status === 'CLEARED' ? 'on' : ''} href="/cheques?status=CLEARED">وصول‌شده {faNum(cleared.length)}</a>
        <a className={status === 'BOUNCED' ? 'on' : ''} href="/cheques?status=BOUNCED">برگشتی {faNum(bounced.length)}</a>
        <span className="aside">جمع در جریان: <Amount rial={sumPending} withUnit /></span>
      </nav>

      {sp.error ? <div className="err">مبلغ یا تاریخ چک درست نیست.</div> : null}

      <div className="card table-wrap" style={{ marginBottom: 14 }}>
        <table>
          <thead>
            <tr><th>مشتری</th><th className="num">مبلغ</th><th>سررسید</th><th>وضعیت</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const d = daysUntil(c.dueDate)
              return (
                <tr key={c.id}>
                  <td>{c.client.name}{c.note ? <div className="small">{c.note}</div> : null}</td>
                  <td className="num"><Amount rial={c.amount} /></td>
                  <td>
                    {fmtJFa(c.dueDate)}
                    {c.status === 'PENDING' && (
                      <div className={'small' + (d < 0 ? ' bad' : '')}>
                        {d < 0 ? `${faNum(-d)} روز گذشته` : d === 0 ? 'امروز' : `${faNum(d)} روز دیگر`}
                      </div>
                    )}
                  </td>
                  <td>
                    {c.status === 'PENDING'
                      ? <span className="badge warn">در جریان</span>
                      : c.status === 'CLEARED'
                        ? <span className="badge ok">وصول‌شده</span>
                        : <span className="badge bad">برگشتی</span>}
                  </td>
                  <td>
                    {c.status === 'PENDING' && (
                      <div className="row-actions">
                        <ActionForm action={setChequeStatus}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="status" value="CLEARED" />
                          <input type="hidden" name="back" value={`/cheques${backSuffix}`} />
                          <SubmitButton variant="secondary" size="sm">وصول شد</SubmitButton>
                        </ActionForm>
                        <ActionForm action={setChequeStatus}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="status" value="BOUNCED" />
                          <input type="hidden" name="back" value={`/cheques${backSuffix}`} />
                          <ConfirmSubmit label="برگشت خورد" size="sm" title="چک برگشتی" description={`چک ${c.client.name} برگشت خورده است؟`} confirmLabel="بله، برگشت خورد" />
                        </ActionForm>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 && (
              <tr><td colSpan={5} className="empty">چکی نیست.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <details className="acc">
        <summary>ثبت چک بدون فاکتور</summary>
        <ActionForm action={createChequeAction}>
          <div className="cols">
            <div className="field">
              <label>مشتری</label>
              <select name="clientId" required>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>مبلغ، تومان</label>
              <AmountInput name="amount" required />
            </div>
          </div>
          <div className="cols">
            <div className="field">
              <label>سررسید</label>
              <input className="input ltr" name="due" defaultValue={todayJalaliStr()} required />
            </div>
            <div className="field">
              <label>توضیحات</label>
              <input className="input" name="note" />
            </div>
          </div>
          <SubmitButton variant="default" size="md">ثبت چک</SubmitButton>
        </ActionForm>
      </details>
    </div>
  )
}
