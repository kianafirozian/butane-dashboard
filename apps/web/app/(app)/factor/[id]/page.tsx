import Link from 'next/link'
import { Flame } from '@/components/Logo'
import { notFound } from 'next/navigation'
import { db, sales, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import Amount from '@/components/Amount'
import { invoiceLabels } from '@/lib/labels'
import { numberToWords, fmtJFa, faNum, faDigits, rialToToman } from '@butane/shared/format'
import { toJalali } from '@butane/shared/jalali'
import PrintButton from '@/components/PrintButton'
import { Button } from '@/components/ui/button'

export default async function FactorPrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser()
  const id = Number((await params).id)
  if (!Number.isFinite(id) || !id) notFound()
  const sale = await db.query.sales.findFirst({
    where: eq(sales.id, id),
    with: { client: true, items: true },
  })
  if (!sale) notFound()

  const total = sale.total
  const j = toJalali(sale.date)
  const items = sale.type === 'GAS'
    ? [{ id: sale.id, name: 'گاز (کیلوگرم)', qty: sale.gasKg ?? 0, unitPrice: sale.gasRate ?? BigInt(0), lineTotal: total }]
    : sale.items

  return (
    <div>
      <div className="fbar">
        <Button asChild variant="ghost" size="default"><Link href={`/factor?type=${sale.type}`}>فاکتور جدید</Link></Button>
        <PrintButton />
      </div>
      <div className="factor">
        <div className="fhead">
          <div className="fbrand">
            <Flame size={22} />
            <strong>نمایندگی بوتان</strong>
          </div>
          <h2>فروشگاه فیروزیان</h2>
          <div style={{ textAlign: 'left', fontSize: 12 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>فاکتور فروش {invoiceLabels[sale.type]}</div>
            <div className="fnum">شماره: {faDigits(String(j.jy))}-{faDigits(String(sale.id).padStart(4, '0'))}</div>
            <div className="fnum">تاریخ: {fmtJFa(sale.date)}</div>
          </div>
        </div>
        <div className="fmeta">
          <div><b>خریدار:</b> {sale.invoiceName ?? sale.client.name}</div>
          {sale.client.phone && <div><b>تلفن:</b> <span className="fnum">{sale.client.phone}</span></div>}
          <div className="col-span-full"><b>آدرس:</b> {sale.invoiceAddress ?? [sale.client.address, sale.client.region].filter(Boolean).join('، ')}</div>
        </div>
        <table>
          <thead>
            <tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد (تومان)</th><th>مبلغ کل (تومان)</th></tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={it.id}>
                <td>{faNum(i + 1)}</td>
                <td>{it.name}</td>
                <td>{faNum(it.qty)}</td>
                <td><Amount rial={it.unitPrice} /></td>
                <td><Amount rial={it.lineTotal} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ftotal"><span>جمع کل فاکتور</span><span><Amount rial={total} /> تومان</span></div>
        <div className="fpay"><b>به حروف:</b> {numberToWords(rialToToman(total))} تومان</div>
        {sale.note ? <div className="fpay"><b>توضیحات:</b> {sale.note}</div> : null}
        <div className="fsign">
          <div>امضای خریدار<br /><br />________________</div>
          <div style={{ textAlign: 'center' }}>مهر و امضای فروشنده<div className="fstamp">محل مهر نمایندگی</div></div>
        </div>
      </div>
    </div>
  )
}
