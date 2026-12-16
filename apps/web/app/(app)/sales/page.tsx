import { db, clients as tClients, sales as tSales, and, asc, desc, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import GasForm from '@/components/GasForm'
import Amount from '@/components/Amount'
import { fmtJFa, faNum, gasStatusLabels, rialToToman } from '@butane/shared/format'
import { updateSaleStatusAction, deleteSaleAction } from './actions'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import SubmitButton from '@/components/SubmitButton'
import { gasStatusOptions } from '@/lib/labels'
import ActionForm from '@/components/ActionForm'

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const sp = await searchParams
  await requireUser()

  const [clients, recentSales, requested, lastRate] = await Promise.all([
    db.select({ id: tClients.id, name: tClients.name, phone: tClients.phone }).from(tClients)
      .where(eq(tClients.active, true)).orderBy(asc(tClients.name)),
    db.query.sales.findMany({
      orderBy: desc(tSales.date),
      limit: 30,
      with: { client: true, cheques: true, items: true },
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
      <div className="cols" style={{ marginBottom: 14, alignItems: 'start' }}>
        {/* The newest gas sale's id as key: after a save the form remounts empty. */}
        <GasForm key={lastRate?.id ?? 0} clients={clients} defaultClientId={Number(sp.client) || undefined} defaultRate={lastRate?.rate ? String(rialToToman(lastRate.rate)) : ''} />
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

      <div className="card">
        <div className="rowsplit"><h3>فروش‌های اخیر</h3><a className="small link" href="/factor">فاکتور تجهیزات</a></div>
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
                      {s.type === 'GAS' ? `کیلویی ${faNum(rialToToman(s.gasRate ?? BigInt(0)))}` : 'تجهیزات'}{s.note ? `، ${s.note}` : ''}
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
                      {s.type === 'PRODUCT' && <Button asChild variant="ghost" size="sm"><Link href={`/factor/${s.id}`}>چاپ</Link></Button>}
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
