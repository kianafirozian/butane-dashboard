import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { db, gasProviders, sales, asc, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { updateGasSaleAction } from '../actions'
import { Button } from '@/components/ui/button'
import SubmitButton from '@/components/SubmitButton'
import { gasStatusOptions } from '@/lib/labels'
import ActionForm from '@/components/ActionForm'
import AmountInput from '@/components/AmountInput'
import { rialToToman } from '@butane/shared/format'

export default async function EditSalePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const sp = await searchParams
  await requireUser()
  const id = Number((await params).id)
  if (!Number.isFinite(id) || !id) notFound()

  const sale = await db.query.sales.findFirst({ where: eq(sales.id, id), with: { client: true } })
  if (!sale) notFound()
  if (sale.type !== 'GAS') redirect('/sales')
  const providers = await db.query.gasProviders.findMany({ orderBy: asc(gasProviders.name) })

  return (
    <div className="narrow">
      <div className="card">
        <div className="rowsplit">
          <h3>ویرایش فروش گاز، {sale.client.name}</h3>
          <Button asChild variant="ghost" size="md"><Link href="/sales">انصراف</Link></Button>
        </div>
        {sp.error ? <div className="err">کیلوگرم یا نرخ درست نیست.</div> : null}
        <ActionForm action={updateGasSaleAction}>
          <input type="hidden" name="id" value={id} />
          <div className="cols">
            <div className="field"><label>کیلوگرم</label>
              <input className="input ltr" name="kg" defaultValue={String(sale.gasKg || 0)} required />
            </div>
            <div className="field"><label>نرخ هر کیلو، تومان</label>
              <AmountInput name="rate" required defaultValue={String(rialToToman(sale.gasRate || BigInt(0)))} />
            </div>
          </div>
          <div className="field"><label>وضعیت</label>
            <select name="status" defaultValue={sale.status || 'DELIVERED'}>
              {gasStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="field"><label>شماره تلفن</label>
            <input className="input ltr" type="tel" name="phone" defaultValue={sale.invoicePhone ?? sale.client.phone} />
          </div>
          <div className="field"><label>ارائه‌دهنده گاز</label>
            <select name="gasProviderId" defaultValue={sale.gasProviderId ?? ''}>
              <option value="">بدون ارائه‌دهنده</option>
              {providers.filter((p) => p.active || p.id === sale.gasProviderId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="field"><label>توضیحات</label>
            <input className="input" name="note" defaultValue={sale.note || ''} />
          </div>
          <SubmitButton variant="default" size="default" className="w-full">ذخیره</SubmitButton>
        </ActionForm>
      </div>
    </div>
  )
}
