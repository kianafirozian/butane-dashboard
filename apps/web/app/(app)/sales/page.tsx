import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import GasForm from '@/components/GasForm'
import Amount from '@/components/Amount'
import { fmtJFa, faNum, gasStatusLabels } from '@butane/shared/format'
import { updateSaleStatusAction, deleteSale } from './actions'
import DeleteSaleButton from '@/components/DeleteSaleButton'

export default async function SalesPage({ searchParams }: { searchParams: { client?: string } }) {
  await requireUser()

  const [clients, recentSales] = await Promise.all([
    prisma.client.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, phone: true },
    }),
    prisma.sale.findMany({
      orderBy: { date: 'desc' },
      take: 30,
      include: { client: true, cheques: true, items: true },
    }),
  ])

  return (
    <div>
      <div className="cols" style={{ marginBottom: 12 }}>
        <GasForm clients={clients} defaultClientId={Number(searchParams.client) || undefined} />
        <div className="card">
          <h3>فروش مخزن / تجهیزات</h3>
          <a className="btn primary" href="/factor">ثبت فاکتور فروش</a>
          <div className="small" style={{ marginTop: 10 }}>برای چاپ و مهر، از فاکتور فروش استفاده کنید</div>
        </div>
      </div>

      <div className="card">
        <h3>فروش‌های اخیر</h3>
        <table>
          <thead>
            <tr>
              <th>تاریخ</th><th>مشتری</th><th>نوع</th><th>جزئیات</th><th>مبلغ</th><th>وضعیت گاز</th><th>عملیات</th>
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
                      ? <span className="badge ok">گاز</span>
                      : <span className="badge mut">تجهیزات</span>}
                  </td>
                  <td className="small">
                    {s.type === 'GAS'
                      ? `${faNum(s.gasKg || 0)} کیلو × ${faNum(Number(s.gasRate || 0))}${s.note ? ` · ${s.note}` : ''}`
                      : (s.items[0]?.name || 'فاکتور') + (s.items.length > 1 ? ` +${faNum(s.items.length - 1)} قلم` : '')}
                  </td>
                  <td><Amount rial={s.total} /></td>
                  <td>
                    {st && info ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 150 }}>
                        <span className={`badge ${info.cls}`}>{info.label}</span>
                        <form action={updateSaleStatusAction} style={{ display: 'flex', gap: 4 }}>
                          <input type="hidden" name="id" value={s.id} />
                          <select name="status" defaultValue={st} className="input" style={{ padding: '6px 8px', fontSize: 12, width: 'auto', flex: 1 }}>
                            <option value="REQUESTED">درخواست گاز</option>
                            <option value="DELIVERED">تخلیه گاز</option>
                            <option value="SETTLED">تسویه گاز</option>
                          </select>
                          <button className="btn sm" type="submit">ذخیره</button>
                        </form>
                      </div>
                    ) : (
                      <span className="small">—</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {s.type === 'GAS' && <a className="btn sm" href={`/sales/${s.id}`}>ویرایش</a>}
                      {s.type === 'PRODUCT' && <a className="btn sm" href={`/factor/${s.id}`}>چاپ فاکتور</a>}
                      <DeleteSaleButton id={s.id} action={deleteSale} />
                    </div>
                  </td>
                </tr>
              )
            })}
            {recentSales.length === 0 && (
              <tr><td colSpan={7} className="small">هنوز فروشی ثبت نشده است</td></tr>
            )}
          </tbody>
        </table>
        <div className="small" style={{ marginTop: 10 }}>
          وضعیت را از منوی کنار هر فروش عوض کنید — با «تسویه گاز»، پول نقدی گرفته‌شده ثبت و حساب مشتری صفر می‌شود
        </div>
      </div>
    </div>
  )
}
