import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { createClientAction } from '../actions'

export default async function NewClientPage({ searchParams }: { searchParams: { error?: string } }) {
  await requireUser()
  const tankModels = await prisma.tankModel.findMany()
  return (
    <div style={{ maxWidth: 620, margin: '0 auto' }}>
      <div className="rowsplit" style={{ marginBottom: 14 }}>
        <h3>مشتری جدید</h3>
        <a className="btn ghost sm" href="/clients">→ بازگشت به لیست</a>
      </div>
      {searchParams.error ? <div className="err">نام و شماره تلفن الزامی است</div> : null}
      <form className="card" action={createClientAction}>
        <div className="cols">
          <div className="field"><label>نام و نام خانوادگی / شرکت *</label><input className="input" name="name" required /></div>
          <div className="field"><label>شماره تلفن *</label><input className="input" name="phone" required style={{ direction: 'ltr', textAlign: 'left' }} /></div>
        </div>
        <div className="cols">
          <div className="field"><label>شماره تلفن دوم</label><input className="input" name="phone2" style={{ direction: 'ltr', textAlign: 'left' }} /></div>
          <div className="field"><label>منطقه</label><input className="input" name="region" placeholder="مثلاً منطقه ۲۲" /></div>
        </div>
        <div className="field"><label>آدرس</label><input className="input" name="address" /></div>
        <div className="cols">
          <div className="field"><label>مدل مخزن مشتری</label>
            <select name="tankModelId" defaultValue="">
              <option value="">— بدون مخزن —</option>
              {tankModels.map((m) => <option key={m.id} value={m.id}>{m.name}{m.brand ? ` — ${m.brand}` : ''}</option>)}
            </select>
          </div>
          <div className="field"><label>ظرفیت مخزن</label><input className="input" name="tankCapacity" placeholder="مثلاً ۵۰۰ گالنی" /></div>
        </div>
        <div className="field"><label>یادداشت</label><textarea className="input" name="note" rows={2} /></div>
        <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }}>ثبت مشتری</button>
    </form>
  </div>
  )
}

