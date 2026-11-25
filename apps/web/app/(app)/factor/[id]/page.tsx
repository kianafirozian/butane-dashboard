import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { fmtJFa, faNum, faDigits } from '@butane/shared/format'
import { toJalali } from '@butane/shared/jalali'
import PrintButton from '@/components/PrintButton'

export default async function FactorPrintPage({ params }: { params: { id: string } }) {
  await requireUser()
  const id = Number(params.id)
  if (!Number.isFinite(id) || !id) notFound()
  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      client: { include: { tankModel: true } },
      items: true,
      cheques: { orderBy: { dueDate: 'asc' } },
      payments: true,
    },
  })
  if (!sale) notFound()

  const total = Number(sale.total)
  const cash = sale.payments.reduce((a, p) => a + Number(p.amount), 0)
  const j = toJalali(sale.date)

  const payParts: string[] = []
  if (cash > 0) payParts.push(`نقدی ${faNum(cash)} ریال`)
  if (sale.cheques.length > 0) {
    payParts.push(
      `${faNum(sale.cheques.length)} فقره چک (${sale.cheques.map((c) => fmtJFa(c.dueDate)).join(' و ')})`
    )
  }
  if (payParts.length === 0) payParts.push('تسویه نشده')

  return (
    <div>
      <div className="fbar">
        <Link className="btn ghost sm" href="/factor">→ فاکتور جدید</Link>
        <span className="small">بعد از چاپ، مهر نمایندگی را پایین فاکتور بزنید</span>
        <PrintButton />
      </div>
      <div className="factor">
        <div className="fhead">
          <div className="fbrand">
            <div className="logo" style={{ background: 'linear-gradient(135deg,#f97316,#dc2626)' }}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                <path d="M12 2c1 4-4 5.5-4 10a4 4 0 0 0 8 0c0-2-1-3-1.5-4-.4 1.4-1.6 1.8-2 1.6.7-1.4.4-3.4-.5-7.6z" fill="#fff" />
                <path d="M12 22c-4 0-7-2.8-7-7 0-2 1-3.7 2-4.7 0 1.2.6 2.2 1.5 2.7C8 15.5 9 17 12 17s4-1.5 4.5-4c.9-.5 1.5-1.5 1.5-2.7 1 1 2 2.7 2 4.7 0 4.2-3 7-7 7z" fill="#fff" opacity=".55" />
              </svg>
            </div>
            <div><h2>نمایندگی فروش بوتان فیروزیان</h2></div>
          </div>
          <div style={{ textAlign: 'left', fontSize: 12 }}>
            <div style={{ fontWeight: 900, fontSize: 14 }}>فاکتور فروش</div>
            <div className="fnum">شماره: {faDigits(String(j.jy))}-{faDigits(String(sale.id).padStart(4, '0'))}</div>
            <div className="fnum">تاریخ: {fmtJFa(sale.date)}</div>
          </div>
        </div>
        <div className="fmeta">
          <div><b>خریدار:</b> {sale.client.name}</div>
          <div><b>تلفن:</b> <span className="fnum">{sale.client.phone}</span></div>
          <div><b>آدرس:</b> {sale.client.address || '—'}{sale.client.region ? ` (${sale.client.region})` : ''}</div>
          <div><b>مخزن مشتری:</b> {sale.client.tankModel ? sale.client.tankModel.name : '—'}</div>
        </div>
        <table>
          <thead>
            <tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد (ریال)</th><th>جمع (ریال)</th></tr>
          </thead>
          <tbody>
            {sale.items.map((it, i) => (
              <tr key={it.id}>
                <td>{faNum(i + 1)}</td>
                <td>{it.name}</td>
                <td>{faNum(it.qty)}</td>
                <td>{faNum(Number(it.unitPrice))}</td>
                <td>{faNum(Number(it.lineTotal))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ftotal"><span>جمع کل فاکتور</span><span>{faNum(total)} ریال</span></div>
        <div className="fpay"><b>نحوه پرداخت:</b> {payParts.join(' + ')}</div>
        {sale.note ? <div className="fpay"><b>توضیحات:</b> {sale.note}</div> : null}
        <div className="fsign">
          <div>امضای فروشنده<br /><br />________________</div>
          <div style={{ textAlign: 'center' }}>مهر و امضای خریدار<div className="fstamp">محل مهر نمایندگی</div></div>
        </div>
      </div>
    </div>
  )
}
