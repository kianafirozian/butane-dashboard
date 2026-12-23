import Link from 'next/link'
import { Flame } from '@/components/Logo'
import { notFound } from 'next/navigation'
import { db, sales, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import Amount from '@/components/Amount'
import { numberToWords, fmtJFa, faNum, faDigits, rialToToman } from '@butane/shared/format'
import { toJalali } from '@butane/shared/jalali'
import PrintButton from '@/components/PrintButton'
import { Button } from '@/components/ui/button'
import { clientTotals, saleDebts } from '@/lib/balance'
import TankReceiptTable from './TankReceiptTable'

export default async function FactorPrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser()
  const id = Number((await params).id)
  if (!Number.isFinite(id) || !id) notFound()
  const sale = await db.query.sales.findFirst({
    where: eq(sales.id, id),
    with: { client: true, items: { with: { product: { with: { tankModel: true } } } } },
  })
  if (!sale) notFound()

  const phone = sale.invoicePhone ?? sale.client.phone
  const total = sale.total
  const [debts, totals] = await Promise.all([saleDebts(sale.clientId), clientTotals(sale.clientId)])
  const remaining = debts.get(sale.id)
  const opening = sale.client.openingBalance
  const overall = (opening ?? BigInt(0)) + totals.saleSum - totals.paySum - totals.cheqSum
  const known = opening !== null || totals.saleSum > BigInt(0) || totals.paySum > BigInt(0) || totals.cheqSum > BigInt(0)
  const debtSum = [...debts.values()].reduce((a, v) => a + v, BigInt(0))
  const openingLeft = overall > BigInt(0) ? overall - debtSum : BigInt(0)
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
          <h2>فروشگاه بوتان</h2>
          <div style={{ textAlign: 'left', fontSize: 12 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>فاکتور فروش</div>
            <div className="fnum">شماره: {faDigits(String(j.jy))}-{faDigits(String(sale.id).padStart(4, '0'))}</div>
            <div className="fnum">تاریخ: {fmtJFa(sale.date)}</div>
          </div>
        </div>
        <div className="fmeta">
          <div><b>خریدار:</b> {sale.invoiceName ?? sale.client.name}</div>
          {phone && <div><b>تلفن:</b> <span className="fnum" dir="ltr">{phone}</span></div>}
          <div><b>تاریخ خرید:</b> {fmtJFa(sale.date)}</div>
          <div className="col-span-full"><b>آدرس:</b> {sale.invoiceAddress ?? [sale.client.address, sale.client.region].filter(Boolean).join('، ')}</div>
        </div>
        {sale.type === 'TANK' ? (
          <TankReceiptTable items={sale.items} />
        ) : (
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
        )}
        <div className="ftotal"><span>جمع کل فاکتور</span><span><Amount rial={total} /> تومان</span></div>
        <div className="fpay"><b>به حروف:</b> {numberToWords(rialToToman(total))} تومان</div>
        <div className="fstate">
          <span><b>وضعیت پرداخت:</b></span>
          <span>{remaining === undefined ? 'درخواست باز است، هنوز بدهی ثبت نشده است' : remaining === BigInt(0) ? 'تسویه شده' : remaining === total ? <>بدهکار، <Amount rial={remaining} /> تومان (پرداختی برای این فاکتور ثبت نشده است)</> : <>بدهکار، <Amount rial={remaining} /> تومان (<Amount rial={total - remaining} /> تومان پرداخت شده است)</>}</span>
        </div>
        {known ? (
          <div className="fstate">
            <span><b>مانده حساب خریدار:</b></span>
            <span>{overall > BigInt(0) ? <>بدهکار، <Amount rial={overall} /> تومان</> : overall < BigInt(0) ? <>بستانکار، <Amount rial={-overall} /> تومان</> : 'تسویه'}</span>
          </div>
        ) : null}
        {known && openingLeft > BigInt(0) ? (
          <div className="fstate">
            <span><b>حساب قبلی:</b></span>
            <span><Amount rial={openingLeft} /> تومان مانده است</span>
          </div>
        ) : null}
        <div className="fsign">
          <div>امضای خریدار<br /><br />________________</div>
          <div style={{ textAlign: 'center' }}>مهر و امضای فروشنده<div className="fstamp">محل مهر نمایندگی</div></div>
        </div>
      </div>
    </div>
  )
}
