import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import Amount from '@/components/Amount'
import { faNum } from '@butane/shared/format'
import {
  createTankModelAction,
  deleteTankModelAction,
  createCategoryAction,
  deleteCategoryAction,
  createProductAction,
  createStockMoveAction,
} from './actions'

const ERRORS: Record<string, string> = {
  name: 'نام مدل الزامی است',
  modelused: 'این مدل به مشتری یا کالا متصل است — اول آن‌ها را تغییر بدهید',
  cat: 'این دسته قبلاً وجود دارد',
  catused: 'دسته دارای کالاست و حذف نمی‌شود',
}

export default async function InventoryPage({ searchParams }: { searchParams: { error?: string } }) {
  await requireUser()

  const [tankModels, categories, products] = await Promise.all([
    prisma.tankModel.findMany({ include: { _count: { select: { products: true } } }, orderBy: { id: 'asc' } }),
    prisma.category.findMany({ include: { _count: { select: { products: true } } }, orderBy: { id: 'asc' } }),
    prisma.product.findMany({
      where: { active: true },
      include: { category: true, tankModel: true },
      orderBy: [{ categoryId: 'asc' }, { name: 'asc' }],
    }),
  ])

  const err = searchParams.error ? ERRORS[searchParams.error] : null
  const physicalProducts = products.filter((p) => !p.isService)

  return (
    <div>
      {err ? <div className="err">{err}</div> : null}

      <div className="rowsplit">
        <h3 style={{ margin: 0 }}>مدل‌های مخزن</h3>
      </div>
      <details className="acc" style={{ marginBottom: 20 }}>
        <summary>افزودن مدل مخزن</summary>
        <form action={createTankModelAction}>
          <div className="cols">
            <div className="field"><label>نام مدل *</label><input className="input" name="name" required placeholder="مثلاً مخزن ۴ تن" /></div>
            <div className="field"><label>برند</label><input className="input" name="brand" /></div>
          </div>
          <div className="cols">
            <div className="field"><label>کاربری</label><input className="input" name="usage" placeholder="صنعتی / خانگی" /></div>
            <div className="field"><label>ظرفیت</label><input className="input" name="capacity" /></div>
          </div>
          <div className="field"><label>یادداشت</label><input className="input" name="note" /></div>
          <button className="btn primary sm">افزودن مدل</button>
        </form>
      </details>

      <div className="mgrid">
        {tankModels.map((m) => (
          <div className="model" key={m.id}>
            <div className="cap">{m.name}</div>
            <div className="brd">{[m.brand, m.usage, m.capacity].filter(Boolean).join(' · ') || '—'}</div>
            <div className="stk">
              <span>موجودی کالاها: {faNum(m._count.products)}</span>
              <form action={deleteTankModelAction}>
                <input type="hidden" name="id" value={m.id} />
                <button className="btn sm ghost">حذف</button>
              </form>
            </div>
          </div>
        ))}
        {tankModels.length === 0 && <div className="small">مدلی ثبت نشده است</div>}
      </div>

      <div className="rowsplit">
        <h3 style={{ margin: 0 }}>دسته‌های کالا</h3>
      </div>
      <div className="mchips">
        {categories.map((c) => (
          <span className="chip" key={c.id}>
            {c.name} ({faNum(c._count.products)})
            {c._count.products === 0 && (
              <form action={deleteCategoryAction}>
                <input type="hidden" name="id" value={c.id} />
                <button className="btn sm danger">×</button>
              </form>
            )}
          </span>
        ))}
      </div>
      <details className="acc">
        <summary>افزودن دسته</summary>
        <form action={createCategoryAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input className="input" name="name" placeholder="نام دسته جدید" required style={{ flex: 1, minWidth: 140 }} />
          <button className="btn primary sm">افزودن دسته</button>
        </form>
      </details>

      <div className="rowsplit" style={{ marginTop: 20 }}>
        <h3 style={{ margin: 0 }}>کاتالوگ و انبار</h3>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr><th>کالا</th><th>دسته</th><th>مدل مرتبط</th><th>موجودی</th><th>قیمت فروش</th></tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b></td>
                <td className="small">{p.category.name}</td>
                <td className="small">{p.tankModel?.name || '—'}</td>
                <td>
                  {p.isService ? (
                    <span className="small">—</span>
                  ) : (
                    <>
                      {faNum(p.stock)}{' '}
                      {p.stock <= p.lowStock && <span className="badge bad">کم شد</span>}
                    </>
                  )}
                </td>
                <td><Amount rial={p.salePrice} /></td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={5} className="small">کالایی در کاتالوگ نیست</td></tr>}
          </tbody>
        </table>
        <div className="small" style={{ marginTop: 10 }}>با هر فروش از کاتالوگ، موجودی خودکار کم می‌شود</div>
      </div>

      <details className="acc" style={{ marginTop: 12 }}>
        <summary>افزودن کالا</summary>
        <form action={createProductAction}>
          <div className="cols">
            <div className="field"><label>نام کالا *</label><input className="input" name="name" required /></div>
            <div className="field">
              <label>دسته *</label>
              <select name="categoryId" required defaultValue="">
                <option value="">— انتخاب دسته —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="cols">
            <div className="field">
              <label>مدل مرتبط (اختیاری)</label>
              <select name="tankModelId" defaultValue="">
                <option value="">— بدون مدل —</option>
                {tankModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="field"><label>قیمت فروش (ریال) *</label><input className="input" name="salePrice" required style={{ direction: 'ltr', textAlign: 'left' }} /></div>
          </div>
          <div className="cols">
            <div className="field"><label>قیمت خرید (ریال)</label><input className="input" name="purchasePrice" style={{ direction: 'ltr', textAlign: 'left' }} /></div>
            <div className="field"><label>موجودی اولیه</label><input className="input" name="stock" defaultValue={0} style={{ direction: 'ltr', textAlign: 'left' }} /></div>
          </div>
          <div className="cols">
            <div className="field"><label>حد هشدار موجودی</label><input className="input" name="lowStock" defaultValue={3} style={{ direction: 'ltr', textAlign: 'left' }} /></div>
            <div className="field" style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 22 }}>
              <input type="checkbox" name="isService" id="isService" />
              <label htmlFor="isService" style={{ margin: 0 }}>خدماتی است (موجودی ندارد)</label>
            </div>
          </div>
          <button className="btn primary sm">افزودن کالا</button>
        </form>
      </details>

      <details className="acc">
        <summary>رسید ورود کالا</summary>
        <form action={createStockMoveAction}>
          <div className="cols">
            <div className="field">
              <label>کالا *</label>
              <select name="productId" required>
                {physicalProducts.map((p) => <option key={p.id} value={p.id}>{p.name} (موجودی {faNum(p.stock)})</option>)}
              </select>
            </div>
            <div className="field"><label>تعداد *</label><input className="input" name="qty" required style={{ direction: 'ltr', textAlign: 'left' }} /></div>
          </div>
          <div className="field"><label>توضیحات</label><input className="input" name="note" /></div>
          <button className="btn primary sm">ثبت ورود</button>
        </form>
      </details>
    </div>
  )
}
