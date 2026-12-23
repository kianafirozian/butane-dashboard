import { db, tankModels as tTankModels, categories as tCategories, products as tProducts, asc, count, eq, sql } from '@butane/db'
import { requireUser } from '@/lib/auth'
import AmountInput from '@/components/AmountInput'
import Amount from '@/components/Amount'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { faNum, rialToToman } from '@butane/shared/format'
import {
  saveTankModelAction,
  deleteTankModelAction,
  saveCategoryAction,
  deleteCategoryAction,
  saveProductAction,
  deleteProductAction,
  createStockMoveAction,
} from './actions'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import SubmitButton from '@/components/SubmitButton'
import ActionForm from '@/components/ActionForm'

const ERRORS: Record<string, string> = {
  name: 'نام، دسته و قیمت را بررسی کنید.',
  stale: 'اطلاعات انبار تغییر کرده است. دوباره بررسی کنید.',
  cat: 'این دسته قبلاً وجود دارد',
  modelused: 'این مدل به مشتری یا کالایی وصل است.',
  catused: 'این دسته کالا دارد.',
  qty: 'تعداد را درست بنویسید.',
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ error?: string; product?: string; model?: string; category?: string }> }) {
  await requireUser()
  const sp = await searchParams

  const [models, cats, products, perModel, perCat] = await Promise.all([
    db.query.tankModels.findMany({ orderBy: asc(tTankModels.id) }),
    db.query.categories.findMany({ orderBy: asc(tCategories.id) }),
    db.query.products.findMany({
      where: eq(tProducts.active, true),
      with: { category: true, tankModel: true },
      orderBy: [asc(tProducts.categoryId), asc(tProducts.name)],
    }),
    db.select({ id: tProducts.tankModelId, n: count() }).from(tProducts).where(eq(tProducts.active, true)).groupBy(tProducts.tankModelId),
    db.select({ id: tProducts.categoryId, n: sql<number>`sum(${tProducts.active})` }).from(tProducts).groupBy(tProducts.categoryId),
  ])
  const modelCount = new Map(perModel.map((r) => [r.id, r.n]))
  const catCount = new Map(perCat.map((r) => [r.id, r.n]))
  const tankModels = models.map((m) => ({ ...m, _count: { products: modelCount.get(m.id) ?? 0 } }))
  const categories = cats.map((c) => ({ ...c, _count: { products: catCount.get(c.id) ?? 0 } }))

  const product = products.find((p) => p.id === Number(sp.product))
  const model = models.find((m) => m.id === Number(sp.model))
  const category = categories.find((c) => c.id === Number(sp.category))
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
                <td>
                  <div>{p.name}</div>
                  <div className="row-actions mt-1 flex-nowrap">
                    <Button asChild size="sm" variant="ghost"><Link href={`/inventory?product=${p.id}#product`}>ویرایش</Link></Button>
                    <ActionForm action={deleteProductAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <ConfirmSubmit label="حذف" size="sm" title="حذف کالا" description={`«${p.name}» از انبار حذف شود؟ فاکتورهای قبلی باقی می‌مانند.`} confirmLabel="حذف کن" />
                    </ActionForm>
                  </div>
                </td>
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
                <td className="num">{p.salePrice ? <Amount rial={p.salePrice} /> : null}</td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={5} className="empty">کالایی ثبت نشده.</td></tr>}
          </tbody>
        </table>
      </div>


      <details className="acc" id="product" open={!!product} key={`product-${product?.id}`}>
        <summary>{product ? 'ویرایش' : 'افزودن'} کالا</summary>
        <ActionForm action={saveProductAction}>
          <input type="hidden" name="originalStock" value={product?.stock ?? 0} />
          <input type="hidden" name="id" value={product?.id ?? ''} />
          <div className="cols">
            <div className="field"><label>نام کالا *</label><input className="input" name="name" defaultValue={product?.name ?? ''} required /></div>
            <div className="field">
              <label>دسته *</label>
              <select name="categoryId" defaultValue={product?.categoryId ?? ''} required>
                <option value="">انتخاب دسته</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="cols">
            <div className="field">
              <label>مدل مخزن</label>
              <select name="tankModelId" defaultValue={product?.tankModelId ?? ''}>
                <option value="">بدون مدل</option>
                {tankModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="field"><label>قیمت فروش، تومان</label><AmountInput name="salePrice" defaultValue={product?.salePrice ? String(rialToToman(product.salePrice)) : ''} /></div>
          </div>
          <div className="cols">
            <div className="field"><label>قیمت خرید، تومان</label><AmountInput name="purchasePrice" defaultValue={product?.purchasePrice ? String(rialToToman(product.purchasePrice)) : ''} /></div>
            <div className="field"><label>{product ? 'موجودی' : 'موجودی اولیه'}</label><input className="input ltr" name="stock" defaultValue={product?.stock ?? 0} required /></div>
          </div>
          <div className="cols">
            <div className="field"><label>حد هشدار موجودی</label><input className="input ltr" name="lowStock" defaultValue={product?.lowStock ?? 3} /></div>
            <div className="field check">
              <input type="checkbox" name="isService" defaultChecked={product?.isService} id="isService" />
              <label htmlFor="isService">خدمات است و موجودی ندارد</label>
            </div>
          </div>
          <SubmitButton variant="default" size="md">{product ? 'ذخیره' : 'افزودن'}</SubmitButton>
          {product && <Button asChild variant="ghost" size="md"><Link href="/inventory">انصراف</Link></Button>}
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
                  <div className="row-actions">
                    <Button asChild size="sm" variant="ghost"><Link href={`/inventory?model=${m.id}#model`}>ویرایش</Link></Button>
                    <ActionForm action={deleteTankModelAction}>
                      <input type="hidden" name="id" value={m.id} />
                      <ConfirmSubmit label="حذف" variant="ghost" size="sm" title="حذف مدل مخزن" description={`مدل «${m.name}» حذف شود؟`} confirmLabel="حذف کن" />
                    </ActionForm>
                  </div>
                </td>
              </tr>
            ))}
            {tankModels.length === 0 && <tr><td colSpan={6} className="empty">مدلی ثبت نشده.</td></tr>}
          </tbody>
        </table>
      </div>
      <details className="acc" id="model" open={!!model} key={`model-${model?.id}`}>
        <summary>{model ? 'ویرایش' : 'افزودن'} مدل مخزن</summary>
        <ActionForm action={saveTankModelAction}>
          <input type="hidden" name="id" value={model?.id ?? ''} />
          <div className="cols">
            <div className="field"><label>نام مدل *</label><input className="input" name="name" defaultValue={model?.name ?? ''} required  /></div>
            <div className="field"><label>برند</label><input className="input" name="brand" defaultValue={model?.brand ?? ''} /></div>
          </div>
          <div className="cols">
            <div className="field"><label>کاربری</label><input className="input" name="usage" defaultValue={model?.usage ?? ''} placeholder="صنعتی / خانگی" /></div>
            <div className="field"><label>ظرفیت</label><input className="input" name="capacity" defaultValue={model?.capacity ?? ''} /></div>
          </div>
          <div className="field"><label>یادداشت</label><input className="input" name="note" defaultValue={model?.note ?? ''} /></div>
          <SubmitButton variant="default" size="md">{model ? 'ذخیره' : 'افزودن'}</SubmitButton>
          {model && <Button asChild variant="ghost" size="md"><Link href="/inventory">انصراف</Link></Button>}
        </ActionForm>
      </details>

      <h3 className="section-title">دسته‌ها</h3>
      <div className="card mb-3">
        {categories.map((c) => (
          <div className="history-item flex-wrap" key={c.id}>
            <span>{c.name} ({faNum(c._count.products)})</span>
            <div className="row-actions flex-wrap">
              <Button asChild variant="ghost" size="sm"><Link href={`/inventory?category=${c.id}#category`}>ویرایش</Link></Button>
              {!catCount.has(c.id) && (
                <ActionForm action={deleteCategoryAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmSubmit label="حذف" variant="ghost" size="sm" title="حذف دسته"
                    description={`دسته «${c.name}» حذف شود؟`} confirmLabel="حذف کن" />
                </ActionForm>
              )}
            </div>
          </div>
        ))}
      </div>
      <details className="acc" id="category" open={!!category} key={`category-${category?.id}`}>
        <summary>{category ? 'ویرایش' : 'افزودن'} دسته</summary>
        <ActionForm action={saveCategoryAction} className="toolbar" style={{ marginBottom: 0 }}>
          <input type="hidden" name="id" value={category?.id ?? ''} />
          <input className="input" name="name" defaultValue={category?.name ?? ''} placeholder="نام دسته" required />
          <SubmitButton variant="default" size="md">{category ? 'ذخیره' : 'افزودن'}</SubmitButton>
          {category && <Button asChild variant="ghost" size="md"><Link href="/inventory">انصراف</Link></Button>}
        </ActionForm>
      </details>

    </div>
  )
}
