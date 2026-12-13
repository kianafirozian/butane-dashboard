import { db, clients as tClients, sales as tSales, and, asc, desc, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import GasForm from '@/components/GasForm'
import Amount from '@/components/Amount'
import { fmtJFa, faNum, gasStatusLabels } from '@butane/shared/format'
import { updateSaleStatusAction, deleteSale } from './actions'
import DeleteSaleButton from '@/components/DeleteSaleButton'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const sp = await searchParams
  await requireUser()

  const [clients, recentSales, requested] = await Promise.all([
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
  ])

  return (
    <div>
      <div className="cols" style={{ marginBottom: 14, alignItems: 'start' }}>
        <GasForm clients={clients} defaultClientId={Number(sp.client) || undefined} />
        <div className="card">
          <h3>در انتظار تخلیه</h3>
          {requested.map((s) => (
            <div className="history-item" key={s.id}>
              <div>{s.client.name}<div className="small">{fmtJFa(s.date)}{s.client.region ? `، ${s.client.region}` : ''}، {faNum(s.gasKg || 0)} کیلو</div></div>
              <div className="row-actions">
                <Button asChild variant="ghost" size="sm"><Link href={`/sales/${s.id}`}>ویرایش</Link></Button>
                <form action={updateSaleStatusAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="status" value="DELIVERED" />
                  <Button type="submit" variant="default" size="sm">تخلیه شد</Button>
                </form>
              </div>
            </div>
          ))}
          {requested.length === 0 && <div className="small">درخواست گاز در انتظار تحویل نیست.</div>}
        </div>
      </div>

      <div className="card">
        <div className="rowsplit"><h3>فروش‌های اخیر</h3><a className="small" href="/factor">فاکتور تجهیزات</a></div>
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
                      {s.type === 'GAS' ? `کیلویی ${faNum(Number(s.gasRate || 0))}` : 'تجهیزات'}{s.note ? `، ${s.note}` : ''}
                    </div>
                  </td>
                  <td className="num"><Amount rial={s.total} /></td>
                  <td>
                    {st && info ? (
                      <div>
                        <form action={updateSaleStatusAction} className="inline-form" title={info.label}>
                          <input type="hidden" name="id" value={s.id} />
                          <select name="status" defaultValue={st}>
                            <option value="REQUESTED">درخواست گاز</option>
                            <option value="DELIVERED">تخلیه گاز</option>
                            <option value="SETTLED">تسویه گاز</option>
                          </select>
                          <Button type="submit" variant="secondary" size="sm">ذخیره</Button>
                        </form>
                      </div>
                    ) : (
                      s.cheques.length > 0 ? <span className="badge warn">چکی</span> : null
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      {s.type === 'GAS' && <Button asChild variant="ghost" size="sm"><Link href={`/sales/${s.id}`}>ویرایش</Link></Button>}
                      {s.type === 'PRODUCT' && <Button asChild variant="ghost" size="sm"><Link href={`/factor/${s.id}`}>چاپ</Link></Button>}
                      <DeleteSaleButton id={s.id} action={deleteSale} />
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
