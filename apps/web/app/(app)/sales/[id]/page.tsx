import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { updateGasSaleAction } from '../actions'

export default async function EditSalePage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { error?: string }
}) {
  await requireUser()
  const id = Number(params.id)
  if (!Number.isFinite(id) || !id) notFound()

  const sale = await prisma.sale.findUnique({ where: { id }, include: { client: true } })
  if (!sale) notFound()
  if (sale.type !== 'GAS') redirect('/sales')

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <div className="toolbar">
        <Link className="btn ghost" href="/sales">→ بازگشت</Link>
      </div>
      <div className="card">
        <div className="rowsplit" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>ویرایش فروش گاز</h3>
          <span className="small">{sale.client.name}</span>
        </div>
        {searchParams.error ? <div className="err">کیلوگرم و نرخ معتبر نیست</div> : null}
        <form action={updateGasSaleAction}>
          <input type="hidden" name="id" value={id} />
          <div className="cols">
            <div className="field"><label>کیلوگرم</label>
              <input className="input" name="kg" defaultValue={String(sale.gasKg || 0)} required style={{ direction: 'ltr', textAlign: 'left' }} />
            </div>
            <div className="field"><label>نرخ هر کیلو (ریال)</label>
              <input className="input" name="rate" defaultValue={String(Number(sale.gasRate || 0))} required style={{ direction: 'ltr', textAlign: 'left' }} />
            </div>
          </div>
          <div className="field"><label>وضعیت</label>
            <select name="status" defaultValue={sale.status || 'DELIVERED'}>
              <option value="REQUESTED">درخواست گاز</option>
              <option value="DELIVERED">تخلیه گاز</option>
              <option value="SETTLED">تسویه گاز</option>
            </select>
          </div>
          <div className="field"><label>توضیحات</label>
            <input className="input" name="note" defaultValue={sale.note || ''} />
          </div>
          <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }}>ذخیره تغییرات</button>
        </form>
      </div>
    </div>
  )
}
