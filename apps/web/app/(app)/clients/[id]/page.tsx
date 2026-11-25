import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import Amount from '@/components/Amount'
import { fmtJFa, faNum, todayJalaliStr, gasStatusLabels } from '@butane/shared/format'
import { createPaymentAction, createChequeForClientAction, updateClientAction, deleteClientAction } from '../actions'

const errorMessages: Record<string, string> = {
  pay: 'مبلغ پرداخت معتبر نیست',
  cheque: 'مبلغ یا سررسید چک معتبر نیست (تاریخ مثل ۱۴۰۵/۰۹/۱۰)',
}

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { error?: string }
}) {
  await requireUser()
  const id = Number(params.id)
  if (!Number.isFinite(id) || !id) notFound()

  const client = await prisma.client.findUnique({
    where: { id },
    include: { tankModel: true },
  })
  if (!client) notFound()

  const [sales, payments, cheques, tankModels] = await Promise.all([
    prisma.sale.findMany({ where: { clientId: id }, include: { cheques: true, items: true }, orderBy: { date: 'desc' }, take: 50 }),
    prisma.payment.findMany({ where: { clientId: id }, orderBy: { date: 'desc' }, take: 50 }),
    prisma.cheque.findMany({ where: { clientId: id }, orderBy: { dueDate: 'desc' }, take: 50 }),
    prisma.tankModel.findMany(),
  ])

  const sums = await Promise.all([
    prisma.sale.aggregate({ where: { clientId: id }, _sum: { total: true } }),
    prisma.payment.aggregate({ where: { clientId: id }, _sum: { amount: true } }),
    prisma.cheque.aggregate({ where: { clientId: id, status: 'CLEARED' }, _sum: { amount: true } }),
  ])
  const saleSum = Number(sums[0]._sum.total || 0)
  const paySum = Number(sums[1]._sum.amount || 0)
  const cheqSum = Number(sums[2]._sum.amount || 0)
  const balance = saleSum - paySum - cheqSum
  const pendingCheques = cheques.filter((c) => c.status === 'PENDING')
  const pendingSum = pendingCheques.reduce((a, c) => a + Number(c.amount), 0)

  type H = { date: Date; label: string; sub: string; amount: number; kind: 'sale' | 'pay' | 'cheque' }
  const history: H[] = []
  for (const s of sales) {
    history.push({
      date: s.date,
      label: s.type === 'GAS' ? `گاز مایع — ${faNum(s.gasKg || 0)} کیلو${s.status ? ` (${gasStatusLabels[s.status]?.label ?? ''})` : ''}` : s.items.length > 0 ? `فاکتور: ${s.items[0]?.name ?? ''}${s.items.length > 1 ? ` +${faNum(s.items.length - 1)} قلم` : ''}` : 'فاکتور فروش',
      sub: fmtJFa(s.date),
      amount: Number(s.total),
      kind: 'sale',
    })
  }
  for (const p of payments) {
    history.push({ date: p.date, label: 'پرداخت نقدی', sub: fmtJFa(p.date) + (p.note ? ` · ${p.note}` : ''), amount: Number(p.amount), kind: 'pay' })
  }
  for (const c of cheques) {
    history.push({
      date: c.dueDate,
      label: `چک — سررسید ${fmtJFa(c.dueDate)}`,
      sub: c.status === 'CLEARED' ? 'وصول شد' : c.status === 'BOUNCED' ? 'برگشت خورد' : 'در جریان',
      amount: Number(c.amount),
      kind: 'cheque',
    })
  }
  history.sort((a, b) => b.date.getTime() - a.date.getTime())

  return (
    <div>
      {searchParams.error ? <div className="err">{errorMessages[searchParams.error] || 'خطا در ثبت'}</div> : null}

      {balance > 0 ? (
        <div className="banner bad">
          <div><b>این مشتری بدهکار است</b><div className="sub">جمع فروش منهای پرداخت‌ها و چک‌های وصولی</div></div>
          <b className="amount" style={{ fontSize: 18 }}><Amount rial={balance} /></b>
        </div>
      ) : pendingCheques.length > 0 ? (
        <div className="banner warn">
          <div><b>چک در جریان دارد</b><div className="sub">{faNum(pendingCheques.length)} فقره چک هنوز وصول نشده</div></div>
          <b className="amount" style={{ fontSize: 18 }}><Amount rial={pendingSum} /></b>
        </div>
      ) : (
        <div className="banner ok">
          <div><b>تسویه شده</b><div className="sub">هیچ بدهی یا چک در جریانی ندارد</div></div>
        </div>
      )}

      <div className="toolbar">
        <Link className="btn ghost" href="/clients">→ بازگشت به لیست</Link>
        <form action={deleteClientAction}>
          <input type="hidden" name="id" value={id} />
          <button className="btn danger sm" type="submit">حذف مشتری</button>
        </form>
        <span style={{ flex: 1 }} />
        <Link className="btn primary" href={`/factor?client=${id}`}>+ ثبت فروش برای این مشتری</Link>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="rowsplit">
          <div>
            <h3 style={{ margin: 0 }}>{client.name}</h3>
            <div className="small" style={{ marginTop: 5 }}>{client.phone}{client.phone2 ? ` · ${client.phone2}` : ''}{client.region ? ` · ${client.region}` : ''}{client.address ? ` · ${client.address}` : ''}</div>
          </div>
        </div>
        <div className="legend" style={{ marginTop: 10 }}>
          <span><i style={{ background: 'var(--primary)' }} />مخزن: {client.tankModel ? `${client.tankModel.name}${client.tankModel.brand ? ` — ${client.tankModel.brand}` : ''}` : 'ندارد'}</span>
          <span><i style={{ background: 'var(--chart-2)' }} />ظرفیت: {client.tankCapacity || '—'}</span>
          {client.note ? <span><i style={{ background: 'var(--warning)' }} />یادداشت: {client.note}</span> : null}
        </div>
      </div>

      <div className="cols" style={{ marginBottom: 12 }}>
        <div className="card">
          <h3>ثبت پرداخت نقدی</h3>
          <form action={createPaymentAction}>
            <input type="hidden" name="clientId" value={id} />
            <div className="cols">
              <div className="field"><label>مبلغ (ریال)</label><input className="input" name="amount" required style={{ direction: 'ltr', textAlign: 'left' }} /></div>
              <div className="field"><label>تاریخ (شمسی)</label><input className="input" name="date" defaultValue={todayJalaliStr()} style={{ direction: 'ltr', textAlign: 'left' }} /></div>
            </div>
            <div className="field"><label>توضیحات</label><input className="input" name="note" /></div>
            <button className="btn primary sm">ثبت پرداخت</button>
          </form>
        </div>
        <div className="card">
          <h3>ثبت چک جدید</h3>
          <form action={createChequeForClientAction}>
            <input type="hidden" name="clientId" value={id} />
            <div className="cols">
              <div className="field"><label>مبلغ (ریال)</label><input className="input" name="amount" required style={{ direction: 'ltr', textAlign: 'left' }} /></div>
              <div className="field"><label>سررسید (شمسی)</label><input className="input" name="due" defaultValue={todayJalaliStr()} required style={{ direction: 'ltr', textAlign: 'left' }} /></div>
            </div>
            <div className="field"><label>توضیحات (بانک، شماره چک...)</label><input className="input" name="note" /></div>
            <button className="btn primary sm">ثبت چک</button>
          </form>
        </div>
      </div>

      <div className="cols">
        <div className="card">
          <h3>تاریخچه فروش و پرداخت</h3>
          {history.slice(0, 40).map((h, i) => (
            <div className="history-item" key={i}>
              <div><b>{h.label}</b><div className="small">{h.sub}</div></div>
              <div style={{ textAlign: 'left' }}>
                <Amount rial={h.amount} />
                <br />
                {h.kind === 'sale' ? <span className="badge mut">فروش</span> : h.kind === 'pay' ? <span className="badge ok">پرداخت</span> : null}
              </div>
            </div>
          ))}
          {history.length === 0 && <div className="small">تاریخچه‌ای وجود ندارد</div>}
        </div>
        <div>
          <div className="card" style={{ marginBottom: 12 }}>
            <h3>مانده حساب</h3>
            <div className="stat" style={{ border: 0, padding: '4px 0' }}><div className="lbl">جمع فروش</div><div className="val"><Amount rial={saleSum} /></div></div>
            <div className="stat" style={{ border: 0, padding: '4px 0 10px' }}><div className="lbl">جمع پرداخت + چک‌های وصولی</div><div className="val" style={{ color: 'var(--success)' }}><Amount rial={paySum + cheqSum} /></div></div>
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b>بدهی مانده</b>
              {balance > 0 ? <b style={{ color: 'var(--destructive)' }}><Amount rial={balance} /></b> : <b style={{ color: 'var(--success)' }}>تسویه</b>}
            </div>
          </div>
          <details className="acc">
            <summary>ویرایش مشتری</summary>
            <form action={updateClientAction}>
              <input type="hidden" name="id" value={id} />
              <div className="cols">
                <div className="field"><label>نام *</label><input className="input" name="name" defaultValue={client.name} required /></div>
                <div className="field"><label>تلفن *</label><input className="input" name="phone" defaultValue={client.phone} required style={{ direction: 'ltr', textAlign: 'left' }} /></div>
              </div>
              <div className="cols">
                <div className="field"><label>تلفن دوم</label><input className="input" name="phone2" defaultValue={client.phone2 || ''} style={{ direction: 'ltr', textAlign: 'left' }} /></div>
                <div className="field"><label>منطقه</label><input className="input" name="region" defaultValue={client.region || ''} /></div>
              </div>
              <div className="field"><label>آدرس</label><input className="input" name="address" defaultValue={client.address || ''} /></div>
              <div className="cols">
                <div className="field">
                  <label>مدل مخزن</label>
                  <select name="tankModelId" defaultValue={client.tankModelId || ''}>
                    <option value="">— بدون مخزن —</option>
                    {tankModels.map((m) => <option key={m.id} value={m.id}>{m.name}{m.brand ? ` — ${m.brand}` : ''}</option>)}
                  </select>
                </div>
                <div className="field"><label>ظرفیت مخزن</label><input className="input" name="tankCapacity" defaultValue={client.tankCapacity || ''} /></div>
              </div>
              <div className="field"><label>یادداشت</label><textarea className="input" name="note" rows={2} defaultValue={client.note || ''} /></div>
              <button className="btn primary sm">ذخیره تغییرات</button>
            </form>
          </details>
        </div>
      </div>
    </div>
  )
}
