import { db, tankModels as tTankModels, categories as tCategories, products as tProducts, asc, count, eq } from '@butane/db'
import { requireUser } from '@/lib/auth'
import AmountInput from '@/components/AmountInput'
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
import ConfirmSubmit from '@/components/ConfirmSubmit'
import SubmitButton from '@/components/SubmitButton'
import ActionForm from '@/components/ActionForm'

const ERRORS: Record<string, string> = {
  name: 'نام مدل الزامی است',
  modelused: 'این مدل به مشتری یا کالایی وصل است. اول آن را عوض کنید.',
  cat: 'این دسته قبلاً وجود دارد',
  catused: 'دسته دارای کالاست و حذف نمی‌شود',
  qty: 'تعداد را درست بنویسید.',
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams
  await requireUser()

  const [models, cats, products, perModel, perCat] = await Promise.all([
    db.query.tankModels.findMany({ orderBy: asc(tTankModels.id) }),
    db.query.categories.findMany({ orderBy: asc(tCategories.id) }),
    db.query.products.findMany({
      where: eq(tProducts.active, true),
      with: { category: true, tankModel: true },
      orderBy: [asc(tProducts.categoryId), asc(tProducts.name)],
    }),
    db.select({ id: tProducts.tankModelId, n: count() }).from(tProducts).groupBy(tProducts.tankModelId),
    db.select({ id: tProducts.categoryId, n: count() }).from(tProducts).groupBy(tProducts.categoryId),
  ])
  const modelCount = new Map(perModel.map((r) => [r.id, r.n]))
  const catCount = new Map(perCat.map((r) => [r.id, r.n]))
  const tankModels = models.map((m) => ({ ...m, _count: { products: modelCount.get(m.id) ?? 0 } }))
  const categories = cats.map((c) => ({ ...c, _count: { products: catCount.get(c.id) ?? 0 } }))

  const err = sp.error ? ERRORS[sp.error] : null
  const physicalProducts = products.filter((p) => !p.isService)

  return (
    <div>
      {err ? <div className="err">{err}</div> : null}

      <h3 className="section-title">کالاها و موجودی</h3>
      <div className="card table-wrap" style={{ marginBottom: 12 }}>
        <table>
          <thead>
            <tr><th>کالا</th><th>دسته</th><th>مدل</th><th className="num">موجودی</th><th className="num">قیمت فروش</th></tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td className="small">{p.category.name}</td>
                <td className="small">{p.tankModel?.name || ''}</td>
                <td className="num">
                  {p.isService ? <span className="small">خدمات</span> : (
                    <>
                      {p.stock <= p.lowStock && <span className="badge bad">کم</span>}{' '}
                      {faNum(p.stock)}
                    </>
                  )}
                </td>
                <td className="num"><Amount rial={p.salePrice} /></td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={5} className="empty">کالایی ثبت نشده.</td></tr>}
          </tbody>
        </table>
      </div>


      <details className="acc">
        <summary>افزودن کالا</summary>
        <ActionForm action={createProductAction}>
          <div className="cols">
            <div className="field"><label>نام کالا *</label><input className="input" name="name" required /></div>
            <div className="field">
              <label>دسته *</label>
              <select name="categoryId" required defaultValue="">
                <option value="">انتخاب دسته</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="cols">
            <div className="field">
              <label>مدل مخزن</label>
              <select name="tankModelId" defaultValue="">
                <option value="">بدون مدل</option>
                {tankModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="field"><label>قیمت فروش، تومان *</label><AmountInput name="salePrice" required /></div>
          </div>
          <div className="cols">
            <div className="field"><label>قیمت خرید، تومان</label><AmountInput name="purchasePrice" /></div>
            <div className="field"><label>موجودی اولیه</label><input className="input ltr" name="stock" defaultValue={0} /></div>
          </div>
          <div className="cols">
            <div className="field"><label>حد هشدار موجودی</label><input className="input ltr" name="lowStock" defaultValue={3} /></div>
            <div className="field check">
              <input type="checkbox" name="isService" id="isService" />
              <label htmlFor="isService">خدمات است و موجودی ندارد</label>
            </div>
          </div>
          <SubmitButton variant="default" size="md">افزودن</SubmitButton>
        </ActionForm>
      </details>

      <details className="acc">
        <summary>رسید ورود کالا</summary>
        <ActionForm action={createStockMoveAction}>
          <div className="cols">
            <div className="field">
              <label>کالا *</label>
              <select name="productId" required>
                {physicalProducts.map((p) => <option key={p.id} value={p.id}>{p.name} (موجودی {faNum(p.stock)})</option>)}
              </select>
            </div>
            <div className="field"><label>تعداد *</label><input className="input ltr" name="qty" required /></div>
          </div>
          <div className="field"><label>توضیحات</label><input className="input" name="note" /></div>
          <SubmitButton variant="default" size="md">ثبت ورود</SubmitButton>
        </ActionForm>
      </details>
      <h3 className="section-title">مدل‌های مخزن</h3>
      <div className="card table-wrap" style={{ marginBottom: 12 }}>
        <table>
          <thead><tr><th>مدل</th><th>برند</th><th>کاربری</th><th>ظرفیت</th><th className="num">کالا</th><th></th></tr></thead>
          <tbody>
            {tankModels.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td>{m.brand || ''}</td>
                <td>{m.usage || ''}</td>
                <td>{m.capacity || ''}</td>
                <td className="num">{faNum(m._count.products)}</td>
                <td>
                  <ActionForm action={deleteTankModelAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <ConfirmSubmit label="حذف" variant="ghost" size="sm" title="حذف مدل مخزن" description={`مدل «${m.name}» حذف شود؟`} confirmLabel="بله، حذف کن" />
                  </ActionForm>
                </td>
              </tr>
            ))}
            {tankModels.length === 0 && <tr><td colSpan={6} className="empty">مدلی ثبت نشده.</td></tr>}
          </tbody>
        </table>
      </div>
      <details className="acc">
        <summary>افزودن مدل مخزن</summary>
        <ActionForm action={createTankModelAction}>
          <div className="cols">
            <div className="field"><label>نام مدل *</label><input className="input" name="name" required  /></div>
            <div className="field"><label>برند</label><input className="input" name="brand" /></div>
          </div>
          <div className="cols">
            <div className="field"><label>کاربری</label><input className="input" name="usage" placeholder="صنعتی / خانگی" /></div>
            <div className="field"><label>ظرفیت</label><input className="input" name="capacity" /></div>
          </div>
          <div className="field"><label>یادداشت</label><input className="input" name="note" /></div>
          <SubmitButton variant="default" size="md">افزودن</SubmitButton>
        </ActionForm>
      </details>

      <h3 className="section-title">دسته‌ها</h3>
      <div className="mchips">
        {categories.map((c) => (
          <span className="chip" key={c.id}>
            {c.name} ({faNum(c._count.products)})
            {c._count.products === 0 && (
              <ActionForm action={deleteCategoryAction}>
                <input type="hidden" name="id" value={c.id} />
                <ConfirmSubmit label="حذف" variant="ghost" size="sm" title="حذف دسته" description={`دسته «${c.name}» حذف شود؟`} confirmLabel="بله، حذف کن" />
              </ActionForm>
            )}
          </span>
        ))}
      </div>
      <details className="acc">
        <summary>افزودن دسته</summary>
        <ActionForm action={createCategoryAction} className="toolbar" style={{ marginBottom: 0 }}>
          <input className="input" name="name" placeholder="نام دسته" required />
          <SubmitButton variant="default" size="md">افزودن</SubmitButton>
        </ActionForm>
      </details>

    </div>
  )
}
