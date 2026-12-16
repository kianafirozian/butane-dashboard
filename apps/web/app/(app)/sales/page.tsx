import { db, gasProviders, sales as tSales, and, asc, desc, eq } from '@butane/db'
import { activeClients } from '@/lib/client-entry'
import { requireUser } from '@/lib/auth'
import GasForm from '@/components/GasForm'
import Amount from '@/components/Amount'
import { fmtJFa, faNum, gasStatusLabels, rialToToman } from '@butane/shared/format'
import { updateSaleStatusAction, deleteSaleAction, saveGasProviderAction, deleteGasProviderAction } from './actions'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import SubmitButton from '@/components/SubmitButton'
import { gasStatusOptions, invoiceLabels } from '@/lib/labels'
import ActionForm from '@/components/ActionForm'

const ERRORS: Record<string, string> = { provider: 'نام ارائه‌دهنده را وارد کنید.' }

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ client?: string; type?: string; error?: string }> }) {
  await requireUser()
  const sp = await searchParams
  const filter = sp.type === 'GAS' || sp.type === 'TANK' || sp.type === 'PACKAGE' || sp.type === 'PRODUCT' ? sp.type : null

  const [clients, providers, recentSales, requested, lastRate] = await Promise.all([
    activeClients(),
    db.query.gasProviders.findMany({ where: eq(gasProviders.active, true), orderBy: asc(gasProviders.name) }),
    db.query.sales.findMany({
      orderBy: desc(tSales.date),
      where: filter ? eq(tSales.type, filter) : undefined,
      limit: 30,
      with: { client: true, cheques: true, items: true, gasProvider: true },
    }),
    db.query.sales.findMany({
      where: and(eq(tSales.type, 'GAS'), eq(tSales.status, 'REQUESTED')),
      orderBy: asc(tSales.date),
      with: { client: true },
    }),
    db.select({ id: tSales.id, rate: tSales.gasRate }).from(tSales).where(eq(tSales.type, 'GAS')).orderBy(desc(tSales.id)).limit(1).get(),
  ])

  return (
    <div>
      {sp.error && ERRORS[sp.error] ? <div className="err">{ERRORS[sp.error]}</div> : null}
      <div className="cols" style={{ marginBottom: 14, alignItems: 'start' }}>
        {/* The newest gas sale's id as key: after a save the form remounts empty. */}
        <GasForm key={lastRate?.id ?? 0} clients={clients} providers={providers} defaultClientId={Number(sp.client) || undefined} defaultRate={lastRate?.rate ? String(rialToToman(lastRate.rate)) : ''} />
        <div className="card">
          <h3>در انتظار تخلیه</h3>
          {requested.map((s) => (
            <div className="history-item" key={s.id}>
              <div>{s.client.name}<div className="small">{fmtJFa(s.date)}{s.client.region ? `، ${s.client.region}` : ''}، {faNum(s.gasKg || 0)} کیلو</div></div>
              <div className="row-actions">
                <Button asChild variant="ghost" size="sm"><Link href={`/sales/${s.id}`}>ویرایش</Link></Button>
                <ActionForm action={updateSaleStatusAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="status" value="DELIVERED" />
                  <SubmitButton variant="default" size="sm">تخلیه شد</SubmitButton>
                </ActionForm>
              </div>
            </div>
          ))}
          {requested.length === 0 && <div className="small">درخواست گاز در انتظار تحویل نیست.</div>}
        </div>
      </div>

      <details className="acc">
        <summary>ارائه‌دهندگان گاز</summary>
        <ActionForm action={saveGasProviderAction} className="toolbar" style={{ marginBottom: 0 }}>
          <input className="input" name="name" placeholder="نام ارائه‌دهنده" required />
          <SubmitButton variant="default" size="md">افزودن</SubmitButton>
        </ActionForm>
        <div className="mt-3">
          {providers.map((p) => (
            <div className="history-item" key={p.id}>
              <span>{p.name}</span>
              <ActionForm action={deleteGasProviderAction}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmSubmit label="حذف" variant="ghost" size="sm" title="حذف ارائه‌دهنده" description={`«${p.name}» از لیست حذف شود؟ فروش‌های قبلی باقی می‌مانند.`} confirmLabel="حذف کن" />
              </ActionForm>
            </div>
          ))}
          {providers.length === 0 && <div className="small">ارائه‌دهنده‌ای ثبت نشده.</div>}
        </div>
      </details>

      <div className="card">
        <div className="rowsplit"><h3>فروش‌های اخیر</h3><a className="small link" href="/factor">فاکتور جدید</a></div>
        <nav className="filters">
          <Link className={!filter ? 'on' : ''} href="/sales">همه</Link>
          {Object.entries(invoiceLabels).map(([type, label]) => (
            <Link key={type} className={filter === type ? 'on' : ''} href={`/sales?type=${type}`}>{label}</Link>
          ))}
        </nav>
        <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>تاریخ</th><th>مشتری</th><th>شرح</th><th className="num">مبلغ</th><th>وضعیت</th><th></th>
            </tr>
          </thead>
          <tbody>
            {recentSales.map((s) => {
              const st = s.type === 'GAS' ? (s.status || 'DELIVERED') : null
              const info = st ? gasStatusLabels[st] : null
              return (
                <tr key={s.id}>
                  <td>{fmtJFa(s.date)}</td>
                  <td>{s.client.name}</td>
                  <td>
                    {s.type === 'GAS'
                      ? `گاز ${faNum(s.gasKg || 0)} کیلو`
                      : (s.items[0]?.name || 'فاکتور') + (s.items.length > 1 ? ` و ${faNum(s.items.length - 1)} قلم دیگر` : '')}
                    <div className="small">
                      {s.type === 'GAS' ? `کیلویی ${faNum(rialToToman(s.gasRate ?? BigInt(0)))}` : invoiceLabels[s.type]}
                      {s.gasProvider ? `، ${s.gasProvider.name}` : ''}{s.note ? `، ${s.note}` : ''}
                    </div>
                  </td>
                  <td className="num"><Amount rial={s.total} /></td>
                  <td>
                    {st && info ? (
                      <div>
                        <ActionForm action={updateSaleStatusAction} className="inline-form" title={info.label}>
                          <input type="hidden" name="id" value={s.id} />
                          <select name="status" defaultValue={st}>
                            {gasStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                          <SubmitButton variant="secondary" size="sm">ذخیره</SubmitButton>
                        </ActionForm>
                      </div>
                    ) : (
                      s.cheques.length > 0 ? <span className="badge warn">چکی</span> : null
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      {s.type === 'GAS' && <Button asChild variant="ghost" size="sm"><Link href={`/sales/${s.id}`}>ویرایش</Link></Button>}
                      <Button asChild variant="ghost" size="sm"><Link href={`/factor/${s.id}`}>چاپ</Link></Button>
                      <ActionForm action={deleteSaleAction}>
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmSubmit label="حذف" size="sm" title="حذف فروش" description="این فروش با پرداخت‌ها و چک‌هایش کامل حذف می‌شود و برنمی‌گردد." confirmLabel="بله، حذف کن" />
                      </ActionForm>
                    </div>
                  </td>
                </tr>
              )
            })}
            {recentSales.length === 0 && (
              <tr><td colSpan={6} className="empty">هنوز فروشی ثبت نشده.</td></tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  )
}
