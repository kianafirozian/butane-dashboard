import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, Phone, Trash2 } from 'lucide-react'
import { db, clients, sales as tSales, payments as tPayments, cheques as tCheques, and, desc, eq, inArray } from '@butane/db'
import { requireUser } from '@/lib/auth'
import Amount from '@/components/Amount'
import AmountInput from '@/components/AmountInput'
import { clientTotals, saleDebts } from '@/lib/balance'
import { buildStatement, type Tone } from '@/lib/statement'
import { faNum, fmtJFa, todayJalaliStr } from '@butane/shared/format'
import { createPaymentAction, createChequeForClientAction, updateClientAction, deleteClientAction, undoPaymentAction } from '../actions'
import { canUndoPayment } from '@/lib/payment-undo'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import { Button } from '@/components/ui/button'
import SubmitButton from '@/components/SubmitButton'
import { tankLabel } from '@/lib/labels'
import OpeningBalanceField from '@/components/OpeningBalanceField'
import ActionForm from '@/components/ActionForm'

const errorMessages: Record<string, string> = {
  pay: 'مبلغ پرداخت درست نیست. فقط عدد بنویسید.',
  paydate: 'تاریخ پرداخت درست نیست (مثل ۱۴۰۵/۰۹/۱۰).',
  cheque: 'مبلغ یا سررسید چک معتبر نیست (تاریخ مثل ۱۴۰۵/۰۹/۱۰)',
  opening: 'مبلغ حساب قبلی را بنویسید.',
  undo: 'این دریافت دیگر برگشت نمی‌خورد. فقط تا نیم ساعت بعد از ثبت می‌شود.',
}
const okMessages: Record<string, string> = { pay: 'دریافت نقدی ثبت شد', cheque: 'چک ثبت شد', undo: 'دریافت نقدی برگردانده شد' }
const toneClass: Record<Tone, string> = { debit: 'amt-debit', credit: 'amt-credit', none: 'amt-none', bad: 'amt-none' }

function Balance({ value }: { value: bigint }) {
  if (value > BigInt(0)) return <Amount rial={value} />
  if (value < BigInt(0)) return <span>بستانکار <Amount rial={-value} /></span>
  return <span className="small">تسویه</span>
}

function UndoPayment({ id, clientId }: { id: number; clientId: number }) {
  return (
    <ActionForm action={undoPaymentAction} className="undo-form">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="clientId" value={clientId} />
      <ConfirmSubmit label="برگرداندن" variant="outline" size="sm" title="این دریافت برگردانده شود؟" description="دریافت حذف می‌شود و مانده حساب به قبل برمی‌گردد." confirmLabel="برگردان" />
    </ActionForm>
  )
}

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string; ok?: string; amt?: string; do?: string; pid?: string }>
}) {
  const user = await requireUser()
  const sp = await searchParams
  const id = Number((await params).id)
  if (!Number.isFinite(id) || !id) notFound()

  const client = await db.query.clients.findFirst({
    where: eq(clients.id, id),
    with: { tankModel: true },
  })
  if (!client) notFound()

  const [sales, recentPayments, cheques, tankModels, totals, debts] = await Promise.all([
    db.query.sales.findMany({ where: eq(tSales.clientId, id), with: { items: true }, orderBy: desc(tSales.date), limit: 50 }),
    db.query.payments.findMany({ where: eq(tPayments.clientId, id), orderBy: [desc(tPayments.date), desc(tPayments.id)], limit: 50 }),
    db.query.cheques.findMany({ where: eq(tCheques.clientId, id), orderBy: desc(tCheques.dueDate), limit: 50 }),
    db.query.tankModels.findMany(),
    clientTotals(id),
    saleDebts(id),
  ])
  // A settlement can be older than the 50 latest payments while its sale is shown; fetch those too.
  const settledIds = sales.filter((s) => s.status === 'SETTLED').map((s) => s.id)
  const settlements = settledIds.length
    ? await db.query.payments.findMany({ where: and(inArray(tPayments.saleId, settledIds), eq(tPayments.kind, 'SETTLEMENT')) })
    : []
  const shownIds = new Set(recentPayments.map((p) => p.id))
  const payments = [...recentPayments, ...settlements.filter((p) => !shownIds.has(p.id))]

  const { saleSum, paySum, cheqSum } = totals
  const opening = client.openingBalance
  const balance = (opening ?? BigInt(0)) + saleSum - paySum - cheqSum
  // No previous balance chosen and nothing recorded yet: show no account state at all.
  const known = opening !== null || saleSum > BigInt(0) || paySum > BigInt(0) || cheqSum > BigInt(0)
  const pendingCheques = cheques.filter((c) => c.status === 'PENDING')
  const pendingSum = pendingCheques.reduce((a, c) => a + c.amount, BigInt(0))
  const statement = buildStatement(balance, sales, payments, cheques, opening !== null ? { amount: opening, date: client.createdAt } : null)
  const undoable = new Set(payments.filter((p) => canUndoPayment(p, user)).map((p) => p.id))
  const flashUndo = sp.ok === 'pay' && undoable.has(Number(sp.pid)) ? Number(sp.pid) : null

  const action = client.active && (sp.do === 'pay' || sp.do === 'cheque') ? sp.do : null
  const okAmount = sp.amt && /^\d{1,16}$/.test(sp.amt) ? BigInt(sp.amt) : null
  const here = `/clients/${id}`

  return (
    <div>
      <div className="client-head">
        <Button asChild variant="ghost" size="icon" className="text-primary hover:text-primary" aria-label="بازگشت به مشتری‌ها" title="مشتری‌ها">
          <Link href="/clients"><ArrowRight aria-hidden="true" /></Link>
        </Button>
        <div className="client-title">
          <h3 className="page-title">{client.name}</h3>
          {(client.phone || client.phone2) && <Button asChild variant="ghost" size="icon" className="flex-none text-primary hover:text-primary" aria-label={`تماس با ${client.name}`}>
            <a href={`tel:${client.phone || client.phone2}`}><Phone aria-hidden="true" /></a>
          </Button>}
        </div>
        <ActionForm action={deleteClientAction}>
          <input type="hidden" name="id" value={id} />
          <ConfirmSubmit icon={<Trash2 aria-hidden="true" />} ariaLabel="حذف مشتری" variant="ghost" size="icon" className="text-destructive hover:bg-destructive-surface hover:text-destructive" title="حذف مشتری" description="اگر این مشتری فروش یا پرداختی دارد، فقط غیرفعال می‌شود و سابقه‌اش می‌ماند." confirmLabel="حذف کن" />
        </ActionForm>
      </div>

      {sp.ok && okMessages[sp.ok] ? (
        <div className="flash" role="status">
          <span>{okMessages[sp.ok]}{okAmount !== null ? <>، <Amount rial={okAmount} withUnit /></> : null}</span>
          {flashUndo !== null ? <UndoPayment id={flashUndo} clientId={id} /> : null}
        </div>
      ) : null}
      {sp.error ? <div className="err">{errorMessages[sp.error] || 'خطا در ثبت'}</div> : null}

      {known || pendingCheques.length > 0 ? (
      <div className={'balance-card ' + (!known ? 'none' : balance > BigInt(0) ? 'bad' : 'ok')}>
        {known ? <div className="lbl">{balance > BigInt(0) ? 'بدهکار است' : balance < BigInt(0) ? 'بستانکار است' : 'حساب تسویه است'}</div> : null}
        {known && balance !== BigInt(0) ? (
          <div className="val"><Amount rial={balance > BigInt(0) ? balance : -balance} withUnit /></div>
        ) : null}
        {pendingCheques.length > 0 ? (
          <div className="note">{faNum(pendingCheques.length)} چک در جریان، <Amount rial={pendingSum} /></div>
        ) : null}
      </div>
      ) : null}

      {client.active ? (
        <div className="client-actions">
          <Button asChild variant="default" size="default"><Link href={`${here}?do=pay`} scroll={false}>دریافت نقد</Link></Button>
          <Button asChild variant="secondary" size="default"><Link href={`${here}?do=cheque`} scroll={false}>دریافت چک</Link></Button>
          <Button asChild variant="secondary" size="default"><Link href={`/sales?client=${id}`}>فروش گاز</Link></Button>
          <Button asChild variant="secondary" size="default"><Link href={`/factor?client=${id}`}>فاکتور</Link></Button>
        </div>
      ) : (
        <div className="hint">این مشتری غیرفعال است.</div>
      )}

      {action === 'pay' ? (
        <ActionForm className="card action-form" action={createPaymentAction}>
          <h3>دریافت نقد از {client.name}</h3>
          <input type="hidden" name="clientId" value={id} />
          <div className="field"><label htmlFor="pay-amount">مبلغ، تومان</label><AmountInput id="pay-amount" name="amount" required autoFocus balance={String(balance)} /></div>
          <div className="cols">
            <div className="field"><label htmlFor="pay-date">تاریخ</label><input className="input ltr" id="pay-date" name="date" defaultValue={todayJalaliStr()} /></div>
            <div className="field"><label htmlFor="pay-note">توضیحات</label><input className="input" id="pay-note" name="note" /></div>
          </div>
          <div className="row-actions">
            <SubmitButton variant="default" size="default">ثبت پرداخت</SubmitButton>
            <Button asChild variant="ghost" size="default"><Link href={here} scroll={false}>انصراف</Link></Button>
          </div>
        </ActionForm>
      ) : null}

      {action === 'cheque' ? (
        <ActionForm className="card action-form" action={createChequeForClientAction}>
          <h3>دریافت چک از {client.name}</h3>
          <input type="hidden" name="clientId" value={id} />
          <div className="field"><label htmlFor="cheque-amount">مبلغ چک، تومان</label><AmountInput id="cheque-amount" name="amount" required autoFocus /></div>
          <div className="cols">
            <div className="field"><label htmlFor="cheque-due">سررسید</label><input className="input ltr" id="cheque-due" name="due" defaultValue={todayJalaliStr()} required /></div>
            <div className="field"><label htmlFor="cheque-note">بانک و شماره چک</label><input className="input" id="cheque-note" name="note" /></div>
          </div>
          <div className="row-actions">
            <SubmitButton variant="default" size="default">ثبت چک</SubmitButton>
            <Button asChild variant="ghost" size="default"><Link href={here} scroll={false}>انصراف</Link></Button>
          </div>
        </ActionForm>
      ) : null}

      <div className="client-grid">
        <div className="card table-wrap">
          <h3>صورت‌حساب</h3>
          <table className="statement">
            <thead><tr><th>شرح</th><th className="num">مبلغ</th><th className="num">مانده</th></tr></thead>
            <tbody>
              {statement.map((r) => {
                const remaining = r.saleId ? debts.get(r.saleId) : undefined
                const boughtOn = r.saleId && r.lines?.length ? fmtJFa(r.date) : null
                const sub = boughtOn ? r.sub.replace(`${boughtOn}، `, '') : r.sub
                return (
                <tr key={r.key}>
                  <td>
                    {r.label}<div className="small">{sub}</div>
                    {remaining !== undefined ? (
                      <div className="mt-1">
                        {remaining === BigInt(0)
                          ? <span className="badge ok">تسویه</span>
                          : <span className="badge bad">بدهکار <Amount rial={remaining} /></span>}
                      </div>
                    ) : null}
                    {r.lines?.length ? (
                      <>
                      {boughtOn ? <div className="small mt-1">تاریخ خرید: {boughtOn}</div> : null}
                      <ul className="stmt-lines">
                        {r.lines.map((l) => (
                          <li key={l.key}>
                            <span className="name">{l.name}</span>
                            <span className="small">{faNum(l.qty)} × <Amount rial={l.unitPrice} /></span>
                            <Amount rial={l.total} />
                          </li>
                        ))}
                      </ul>
                      </>
                    ) : null}
                    {remaining !== undefined && remaining > BigInt(0) ? (
                      <div className="small mt-1">
                        {remaining === r.amount
                          ? 'پرداختی برای این فروش ثبت نشده است'
                          : <><Amount rial={r.amount - remaining} /> پرداخت شده است، <Amount rial={remaining} /> مانده است</>}
                      </div>
                    ) : null}
                    {r.paymentId !== undefined && undoable.has(r.paymentId) ? <UndoPayment id={r.paymentId} clientId={id} /> : null}
                  </td>
                  <td className={'num ' + toneClass[r.tone]}><Amount rial={r.amount} /></td>
                  <td className="num"><Balance value={r.after} /></td>
                </tr>
                )
              })}
              {statement.length === 0 && <tr><td colSpan={3} className="empty">هنوز گردشی ثبت نشده.</td></tr>}
            </tbody>
          </table>
        </div>

        <div>
          <div className="card stack-gap">
            <dl className="facts">
              {(client.phone || client.phone2) && <>
                <dt>تلفن</dt>
                <dd className="row-actions">
                  {[client.phone, client.phone2].map((phone, index) => phone && (
                    <a key={index} className="link" href={`tel:${phone}`} dir="ltr">{phone}</a>
                  ))}
                </dd>
              </>}
              {client.region || client.address ? <><dt>آدرس</dt><dd>{[client.region, client.address].filter(Boolean).join('، ')}</dd></> : null}
              <dt>مخزن</dt><dd>{tankLabel(client.tankModel) || 'ندارد'}{client.tankCapacity ? `، ${client.tankCapacity}` : ''}</dd>
              {client.note ? <><dt>یادداشت</dt><dd>{client.note}</dd></> : null}
            </dl>
          </div>
          {known ? <div className="card stack-gap">
            <h3>جمع حساب</h3>
            {opening !== null && opening !== BigInt(0) ? <div className="ledger"><span>حساب قبلی</span><Balance value={opening} /></div> : null}
            <div className="ledger"><span>جمع فروش</span><Amount rial={saleSum} /></div>
            <div className="ledger"><span>نقد دریافتی</span><Amount rial={paySum} /></div>
            <div className="ledger"><span>چک وصول‌شده</span><Amount rial={cheqSum} /></div>
            <div className="ledger"><span>مانده</span><Balance value={balance} /></div>
          </div> : null}
          <details className="acc">
            <summary>ویرایش مشتری</summary>
            <ActionForm action={updateClientAction}>
              <input type="hidden" name="id" value={id} />
              <div className="cols">
                <div className="field"><label>نام *</label><input className="input" name="name" defaultValue={client.name} required /></div>
                <div className="field"><label>تلفن</label><input className="input ltr" name="phone" defaultValue={client.phone} /></div>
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
              <OpeningBalanceField value={opening === null ? null : String(opening)} />
              <div className="field"><label>یادداشت</label><textarea className="input" name="note" rows={2} defaultValue={client.note || ''} /></div>
              <SubmitButton variant="default" size="md">ذخیره</SubmitButton>
            </ActionForm>
          </details>
        </div>
      </div>
    </div>
  )
}
