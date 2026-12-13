import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db, clients, sales as tSales, payments as tPayments, cheques as tCheques, desc, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import Amount from '@/components/Amount'
import { clientTotals } from '@/lib/balance'
import { fmtJFa, faNum, todayJalaliStr, gasStatusLabels } from '@butane/shared/format'
import { createPaymentAction, createChequeForClientAction, updateClientAction, deleteClientAction } from '../actions'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import { Button } from '@/components/ui/button'
import SubmitButton from '@/components/SubmitButton'
import { tankLabel } from '@/lib/labels'

const errorMessages: Record<string, string> = {
  pay: 'مبلغ پرداخت درست نیست. فقط عدد بنویسید.',
  paydate: 'تاریخ پرداخت درست نیست (مثل ۱۴۰۵/۰۹/۱۰).',
  cheque: 'مبلغ یا سررسید چک معتبر نیست (تاریخ مثل ۱۴۰۵/۰۹/۱۰)',
}

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const sp = await searchParams
  await requireUser()
  const id = Number((await params).id)
  if (!Number.isFinite(id) || !id) notFound()

  const client = await db.query.clients.findFirst({
    where: eq(clients.id, id),
    with: { tankModel: true },
  })
  if (!client) notFound()

  const [sales, payments, cheques, tankModels] = await Promise.all([
    db.query.sales.findMany({ where: eq(tSales.clientId, id), with: { cheques: true, items: true }, orderBy: desc(tSales.date), limit: 50 }),
    db.query.payments.findMany({ where: eq(tPayments.clientId, id), orderBy: desc(tPayments.date), limit: 50 }),
    db.query.cheques.findMany({ where: eq(tCheques.clientId, id), orderBy: desc(tCheques.dueDate), limit: 50 }),
    db.query.tankModels.findMany(),
  ])

  const { saleSum, paySum, cheqSum } = await clientTotals(id)
  const balance = saleSum - paySum - cheqSum
  const pendingCheques = cheques.filter((c) => c.status === 'PENDING')
  const pendingSum = pendingCheques.reduce((a, c) => a + c.amount, BigInt(0))

  type H = { date: Date; label: string; sub: string; amount: bigint; kind: 'sale' | 'pay' | 'cheque'; pending?: boolean }
  const history: H[] = []
  for (const s of sales) {
    history.push({
      date: s.date,
      label: s.type === 'GAS' ? `گاز ${faNum(s.gasKg || 0)} کیلو${s.status ? ` (${gasStatusLabels[s.status]?.label ?? ''})` : ''}` : s.items.length > 0 ? `فاکتور: ${s.items[0]?.name ?? ''}${s.items.length > 1 ? ` +${faNum(s.items.length - 1)} قلم` : ''}` : 'فاکتور فروش',
      sub: fmtJFa(s.date),
      amount: s.total,
      kind: 'sale',
      pending: s.status === 'REQUESTED',
    })
  }
  for (const p of payments) {
    history.push({ date: p.date, label: 'پرداخت نقدی', sub: fmtJFa(p.date) + (p.note ? ` · ${p.note}` : ''), amount: p.amount, kind: 'pay' })
  }
  for (const c of cheques) {
    history.push({
      date: c.dueDate,
      label: `چک، سررسید ${fmtJFa(c.dueDate)}`,
      sub: c.status === 'CLEARED' ? 'وصول شد' : c.status === 'BOUNCED' ? 'برگشت خورد' : 'در جریان',
      amount: c.amount,
      kind: 'cheque',
    })
  }
  history.sort((a, b) => b.date.getTime() - a.date.getTime())

  return (
    <div>
      {sp.error ? <div className="err">{errorMessages[sp.error] || 'خطا در ثبت'}</div> : null}

      <div className="rowsplit">
        <div>
          <a className="small" href="/clients">مشتری‌ها</a>
          <h3 style={{ fontSize: 18 }}>{client.name}</h3>
        </div>
        <div className="row-actions">
          {client.active && <Button asChild variant="secondary" size="default"><Link href={`/sales?client=${id}`}>فروش گاز</Link></Button>}
          {client.active && <Button asChild variant="default" size="default"><Link href={`/factor?client=${id}`}>فاکتور</Link></Button>}
        </div>
      </div>

      {balance > BigInt(0) ? (
        <div className="status-line bad"><span>بدهکار</span><Amount rial={balance} /></div>
      ) : pendingCheques.length > 0 ? (
        <div className="status-line warn"><span>{faNum(pendingCheques.length)} چک وصول‌نشده</span><Amount rial={pendingSum} /></div>
      ) : (
        <div className="status-line ok"><span>حساب تسویه است</span></div>
      )}

      <div className="card" style={{ marginBottom: 14 }}>
        <dl className="facts">
          <dt>تلفن</dt><dd><a href={`tel:${client.phone}`} dir="ltr">{client.phone}</a>{client.phone2 ? <>، <a href={`tel:${client.phone2}`} dir="ltr">{client.phone2}</a></> : null}</dd>
          {client.region || client.address ? <><dt>آدرس</dt><dd>{[client.region, client.address].filter(Boolean).join('، ')}</dd></> : null}
          <dt>مخزن</dt><dd>{tankLabel(client.tankModel) || 'ندارد'}{client.tankCapacity ? `، ${client.tankCapacity}` : ''}</dd>
          {client.note ? <><dt>یادداشت</dt><dd>{client.note}</dd></> : null}
        </dl>
      </div>

      <div className="cols" style={{ marginBottom: 14 }}>
        <div className="card">
          <h3>دریافت نقدی</h3>
          <form action={createPaymentAction}>
            <input type="hidden" name="clientId" value={id} />
            <div className="cols">
              <div className="field"><label>مبلغ (ریال)</label><input className="input ltr" name="amount" required /></div>
              <div className="field"><label>تاریخ</label><input className="input ltr" name="date" defaultValue={todayJalaliStr()} /></div>
            </div>
            <div className="field"><label>توضیحات</label><input className="input" name="note" /></div>
            <SubmitButton variant="default" size="md">ثبت پرداخت</SubmitButton>
          </form>
        </div>
        <div className="card">
          <h3>دریافت چک</h3>
          <form action={createChequeForClientAction}>
            <input type="hidden" name="clientId" value={id} />
            <div className="cols">
              <div className="field"><label>مبلغ (ریال)</label><input className="input ltr" name="amount" required /></div>
              <div className="field"><label>سررسید</label><input className="input ltr" name="due" defaultValue={todayJalaliStr()} required /></div>
            </div>
            <div className="field"><label>بانک و شماره چک</label><input className="input" name="note" /></div>
            <SubmitButton variant="default" size="md">ثبت چک</SubmitButton>
          </form>
        </div>
      </div>

      <div className="cols">
        <div className="card">
          <h3>گردش حساب</h3>
          {history.slice(0, 40).map((h, i) => (
            <div className="history-item" key={i}>
              <div>{h.label}<div className="small">{h.sub}</div></div>
              <div className="end">
                <Amount rial={h.amount} />
                <div className="small">{h.kind === 'sale' ? (h.pending ? 'در انتظار تحویل' : 'بدهکار') : h.kind === 'pay' ? 'بستانکار' : ''}</div>
              </div>
            </div>
          ))}
          {history.length === 0 && <div className="small">هنوز گردشی ثبت نشده.</div>}
        </div>
        <div>
          <div className="card" style={{ marginBottom: 14 }}>
            <h3>مانده حساب</h3>
            <div className="ledger"><span>جمع فروش</span><Amount rial={saleSum} /></div>
            <div className="ledger"><span>نقد دریافتی</span><Amount rial={paySum} /></div>
            <div className="ledger"><span>چک وصول‌شده</span><Amount rial={cheqSum} /></div>
            <div className="ledger"><span>مانده</span>{balance > BigInt(0) ? <Amount rial={balance} /> : <span>تسویه</span>}</div>
          </div>
          <details className="acc">
            <summary>ویرایش مشتری</summary>
            <form action={updateClientAction}>
              <input type="hidden" name="id" value={id} />
              <div className="cols">
                <div className="field"><label>نام *</label><input className="input" name="name" defaultValue={client.name} required /></div>
                <div className="field"><label>تلفن *</label><input className="input ltr" name="phone" defaultValue={client.phone} required /></div>
              </div>
              <div className="cols">
                <div className="field"><label>تلفن دوم</label><input className="input ltr" name="phone2" defaultValue={client.phone2 || ''} /></div>
                <div className="field"><label>منطقه</label><input className="input" name="region" defaultValue={client.region || ''} /></div>
              </div>
              <div className="field"><label>آدرس</label><input className="input" name="address" defaultValue={client.address || ''} /></div>
              <div className="cols">
                <div className="field">
                  <label>مدل مخزن</label>
                  <select name="tankModelId" defaultValue={client.tankModelId || ''}>
                    <option value="">بدون مخزن</option>
                    {tankModels.map((m) => <option key={m.id} value={m.id}>{tankLabel(m)}</option>)}
                  </select>
                </div>
                <div className="field"><label>ظرفیت مخزن</label><input className="input" name="tankCapacity" defaultValue={client.tankCapacity || ''} /></div>
              </div>
              <div className="field"><label>یادداشت</label><textarea className="input" name="note" rows={2} defaultValue={client.note || ''} /></div>
              <SubmitButton variant="default" size="md">ذخیره</SubmitButton>
            </form>
          </details>
          <form action={deleteClientAction}>
            <input type="hidden" name="id" value={id} />
            <ConfirmSubmit label="حذف مشتری" size="md" title="حذف مشتری" description="اگر این مشتری فروش یا پرداختی دارد، فقط غیرفعال می‌شود و سابقه‌اش می‌ماند." confirmLabel="بله، حذف کن" />
          </form>
        </div>
      </div>
    </div>
  )
}
