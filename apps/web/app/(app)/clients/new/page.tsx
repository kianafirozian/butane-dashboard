import { db } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { createClientAction } from '../actions'
import Link from 'next/link'
import { UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import SubmitButton from '@/components/SubmitButton'
import { tankLabel } from '@/lib/labels'
import OpeningBalanceField from '@/components/OpeningBalanceField'
import ActionForm from '@/components/ActionForm'

export default async function NewClientPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams
  await requireUser()
  const tankModels = await db.query.tankModels.findMany()
  return (
    <div className="narrow">
      <div className="rowsplit">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><UserPlus size={22} aria-hidden="true" />مشتری جدید</h3>
        <Button asChild variant="ghost" size="default"><Link href="/clients">انصراف</Link></Button>
      </div>
      {sp.error ? <div className="err">{sp.error === 'opening' ? 'مبلغ حساب قبلی را بنویسید.' : 'نام و شماره تلفن الزامی است'}</div> : null}
      <ActionForm className="card" action={createClientAction}>
        <div className="cols">
          <div className="field"><label>نام یا شرکت *</label><input className="input" name="name" required /></div>
          <div className="field"><label>تلفن *</label><input className="input ltr" name="phone" required /></div>
        </div>
        <div className="cols">
          <div className="field"><label>تلفن دوم</label><input className="input ltr" name="phone2" /></div>
          <div className="field"><label>منطقه</label><input className="input" name="region" placeholder="مثلاً منطقه ۲۲" /></div>
        </div>
        <div className="field"><label>آدرس</label><input className="input" name="address" /></div>
        <div className="cols">
          <div className="field"><label>مدل مخزن</label>
            <select name="tankModelId" defaultValue="">
              <option value="">بدون مخزن</option>
              {tankModels.map((m) => <option key={m.id} value={m.id}>{tankLabel(m)}</option>)}
            </select>
          </div>
          <div className="field"><label>ظرفیت مخزن</label><input className="input" name="tankCapacity" placeholder="مثلاً ۵۰۰ گالنی" /></div>
        </div>
        <OpeningBalanceField />
        <div className="field"><label>یادداشت</label><textarea className="input" name="note" rows={2} /></div>
        <SubmitButton variant="outline" size="default" className="w-full">ثبت مشتری</SubmitButton>
      </ActionForm>
    </div>
  )
}

