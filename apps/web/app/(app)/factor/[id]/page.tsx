import Link from 'next/link'
import { Flame } from '@/components/Logo'
import { notFound } from 'next/navigation'
import { db, sales, cheques, asc, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { fmtJFa, faNum, faDigits, rialToToman } from '@butane/shared/format'
import { toJalali } from '@butane/shared/jalali'
import PrintButton from '@/components/PrintButton'
import { Button } from '@/components/ui/button'

export default async function FactorPrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser()
  const id = Number((await params).id)
  if (!Number.isFinite(id) || !id) notFound()
  const sale = await db.query.sales.findFirst({
    where: eq(sales.id, id),
    with: {
      client: { with: { tankModel: true } },
      items: true,
      cheques: { orderBy: asc(cheques.dueDate) },
      payments: true,
    },
  })
  if (!sale) notFound()

  const total = sale.total
  const cash = sale.payments.reduce((a, p) => a + p.amount, BigInt(0))
  const j = toJalali(sale.date)

  const payParts: string[] = []
  if (cash > BigInt(0)) payParts.push(`نقدی ${faNum(rialToToman(cash))} تومان`)
  if (sale.cheques.length > 0) {
    payParts.push(
      `${faNum(sale.cheques.length)} فقره چک (${sale.cheques.map((c) => fmtJFa(c.dueDate)).join(' و ')})`
    )
  }
  if (payParts.length === 0) payParts.push('تسویه نشده')

  return (
    <div>
      <div className="fbar">
        <Button asChild variant="ghost" size="default"><Link href="/factor">فاکتور جدید</Link></Button>
        <PrintButton />
      </div>
      <div className="factor">
        <div className="fhead">
          <div className="fbrand">
            <Flame size={22} />
            <div><h2>نمایندگی فروش بوتان فیروزیان</h2></div>
          </div>
          <div style={{ textAlign: 'left', fontSize: 12 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>فاکتور فروش</div>
            <div className="fnum">شماره: {faDigits(String(j.jy))}-{faDigits(String(sale.id).padStart(4, '0'))}</div>
            <div className="fnum">تاریخ: {fmtJFa(sale.date)}</div>
          </div>
        </div>
        <div className="fmeta">
          <div><b>خریدار:</b> {sale.client.name}</div>
          <div><b>تلفن:</b> <span className="fnum">{sale.client.phone}</span></div>
          <div><b>آدرس:</b> {sale.client.address || ''}{sale.client.region ? ` (${sale.client.region})` : ''}</div>
          <div><b>مخزن مشتری:</b> {sale.client.tankModel ? sale.client.tankModel.name : ''}</div>
        </div>
        <table>
          <thead>
            <tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد (تومان)</th><th>جمع (تومان)</th></tr>
          </thead>
          <tbody>
            {sale.items.map((it, i) => (
              <tr key={it.id}>
                <td>{faNum(i + 1)}</td>
                <td>{it.name}</td>
                <td>{faNum(it.qty)}</td>
                <td>{faNum(rialToToman(it.unitPrice))}</td>
                <td>{faNum(rialToToman(it.lineTotal))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ftotal"><span>جمع کل فاکتور</span><span>{faNum(rialToToman(total))} تومان</span></div>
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
