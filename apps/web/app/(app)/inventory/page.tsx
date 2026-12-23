import { db, tankModels as tTankModels, categories as tCategories, products as tProducts, asc, count, eq, sql } from '@butane/db'
import { requireUser } from '@/lib/auth'
import AmountInput from '@/components/AmountInput'
import { PackagePlus, ArrowDownToLine } from 'lucide-react'
import InventoryList from './InventoryList'
import InventoryDialog from './InventoryDialog'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { faNum, rialToToman } from '@butane/shared/format'
import {
  saveTankModelAction,
  deleteTankModelAction,
  saveCategoryAction,
  deleteCategoryAction,
  saveProductAction,
  createStockMoveAction,
} from './actions'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import SubmitButton from '@/components/SubmitButton'
import ActionForm from '@/components/ActionForm'

const ERRORS: Record<string, string> = {
  missing: 'نام را وارد کنید.',
  name: 'نام، دسته و قیمت را بررسی کنید.',
  stale: 'اطلاعات انبار تغییر کرده است. دوباره بررسی کنید.',
  cat: 'این دسته قبلاً وجود دارد',
  modelused: 'این مدل به مشتری یا کالایی وصل است.',
  catused: 'این دسته کالا دارد.',
  qty: 'تعداد را درست بنویسید.',
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ error?: string; product?: string; receipt?: string; model?: string; category?: string }> }) {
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
  const err = sp.error ? ERRORS[sp.error] ?? null : null
  const physicalProducts = products.filter((p) => !p.isService)

  return (
    <div>
      {err && !sp.product && !sp.model && !sp.category && !sp.receipt ? <div className="err">{err}</div> : null}

      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl">کالاها و موجودی</h1>
        <div className="flex flex-wrap gap-2">
          {physicalProducts.length > 0 && (
            <Button asChild size="md" variant="secondary" className="px-3">
              <Link href="/inventory?receipt=1" replace scroll={false}><ArrowDownToLine />ثبت ورود</Link>
            </Button>
          )}
          <Button asChild size="md" className="px-3">
            <Link href="/inventory?product=new" replace scroll={false}><PackagePlus />افزودن کالا</Link>
          </Button>
        </div>
      </header>
      <InventoryList items={products.map(p => ({
        id: p.id, name: p.name, category: p.category.name, model: p.tankModel?.name ?? '',
        stock: p.stock, lowStock: p.lowStock, isService: p.isService, salePrice: String(p.salePrice),
      }))} />

      {(product || sp.product === 'new') && (
        <InventoryDialog error={err} title={product ? 'ویرایش کالا' : 'افزودن کالا'}>
          <ActionForm action={saveProductAction}>
            <input type="hidden" name="originalStock" value={product?.stock ?? 0} />
            <input type="hidden" name="id" value={product?.id ?? ''} />
            <div className="cols">
              <div className="field"><label htmlFor="inventory-name">نام کالا *</label><input className="input" id="inventory-name" name="name" defaultValue={product?.name ?? ''} required /></div>
              <div className="field">
                <label htmlFor="inventory-categoryId">دسته *</label>
                <select id="inventory-categoryId" name="categoryId" defaultValue={product?.categoryId ?? ''} required>
                  <option value="">انتخاب دسته</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="cols">
              <div className="field">
                <label htmlFor="inventory-tankModelId">مدل مخزن</label>
                <select id="inventory-tankModelId" name="tankModelId" defaultValue={product?.tankModelId ?? ''}>
                  <option value="">بدون مدل</option>
                  {tankModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div className="field"><label htmlFor="inventory-salePrice">قیمت فروش، تومان</label><AmountInput id="inventory-salePrice" name="salePrice" defaultValue={product?.salePrice ? String(rialToToman(product.salePrice)) : ''} /></div>
            </div>
            <div className="cols">
              <div className="field"><label htmlFor="inventory-purchasePrice">قیمت خرید، تومان</label><AmountInput id="inventory-purchasePrice" name="purchasePrice" defaultValue={product?.purchasePrice ? String(rialToToman(product.purchasePrice)) : ''} /></div>
              <div className="field"><label htmlFor="inventory-stock">{product ? 'موجودی' : 'موجودی اولیه'}</label><input className="input ltr" id="inventory-stock" name="stock" defaultValue={product?.stock ?? 0} required /></div>
            </div>
            <div className="cols">
              <div className="field"><label htmlFor="inventory-lowStock">حد هشدار موجودی</label><input className="input ltr" id="inventory-lowStock" name="lowStock" defaultValue={product?.lowStock ?? 3} /></div>
              <div className="field check">
                <input type="checkbox" name="isService" defaultChecked={product?.isService} id="isService" />
                <label htmlFor="isService">خدمات است و موجودی ندارد</label>
              </div>
            </div>
            <SubmitButton variant="default" size="md">{product ? 'ذخیره' : 'افزودن'}</SubmitButton>
            {product && <Button asChild variant="ghost" size="md"><Link href="/inventory" replace scroll={false}>انصراف</Link></Button>}
          </ActionForm>
        </InventoryDialog>
      )}
      {!sp.product && sp.receipt && physicalProducts.length > 0 && (
        <InventoryDialog error={err} title="رسید ورود کالا">
          <ActionForm action={createStockMoveAction}>
            <div className="cols">
              <div className="field">
                <label htmlFor="inventory-productId">کالا *</label>
                <select id="inventory-productId" name="productId" required>
                  {physicalProducts.map((p) => <option key={p.id} value={p.id}>{p.name} (موجودی {faNum(p.stock)})</option>)}
                </select>
              </div>
              <div className="field"><label htmlFor="inventory-qty">تعداد *</label><input className="input ltr" id="inventory-qty" name="qty" required /></div>
            </div>
            <div className="field"><label htmlFor="inventory-note">توضیحات</label><input className="input" id="inventory-note" name="note" /></div>
            <SubmitButton variant="default" size="md">ثبت ورود</SubmitButton>
          </ActionForm>
        </InventoryDialog>
      )}

      <details className="acc">
        <summary>مدل‌های مخزن ({faNum(tankModels.length)})</summary>
        <div className="table-wrap mb-3">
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
                      <Button asChild size="sm" variant="ghost"><Link href={`/inventory?model=${m.id}`} replace scroll={false}>ویرایش</Link></Button>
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
        <Button asChild variant="secondary" size="md">
          <Link href="/inventory?model=new" replace scroll={false}>افزودن مدل مخزن</Link>
        </Button>
      </details>
      {!sp.product && !sp.receipt && (model || sp.model === 'new') && (
        <InventoryDialog error={err} title={model ? 'ویرایش مدل مخزن' : 'افزودن مدل مخزن'}>
          <ActionForm action={saveTankModelAction}>
            <input type="hidden" name="id" value={model?.id ?? ''} />
            <div className="cols">
              <div className="field"><label htmlFor="inventory-name">نام مدل *</label><input className="input" id="inventory-name" name="name" defaultValue={model?.name ?? ''} required /></div>
              <div className="field"><label htmlFor="inventory-brand">برند</label><input className="input" id="inventory-brand" name="brand" defaultValue={model?.brand ?? ''} /></div>
            </div>
            <div className="cols">
              <div className="field"><label htmlFor="inventory-usage">کاربری</label><input className="input" id="inventory-usage" name="usage" defaultValue={model?.usage ?? ''} placeholder="صنعتی / خانگی" /></div>
              <div className="field"><label htmlFor="inventory-capacity">ظرفیت</label><input className="input" id="inventory-capacity" name="capacity" defaultValue={model?.capacity ?? ''} /></div>
            </div>
            <div className="field"><label htmlFor="inventory-note">یادداشت</label><input className="input" id="inventory-note" name="note" defaultValue={model?.note ?? ''} /></div>
            <SubmitButton variant="default" size="md">{model ? 'ذخیره' : 'افزودن'}</SubmitButton>
            {model && <Button asChild variant="ghost" size="md"><Link href="/inventory" replace scroll={false}>انصراف</Link></Button>}
          </ActionForm>
        </InventoryDialog>
      )}

      <details className="acc">
        <summary>دسته‌ها ({faNum(categories.length)})</summary>
        <div className="mb-3">
          {categories.map((c) => (
            <div className="history-item flex-wrap" key={c.id}>
              <span>{c.name} ({faNum(c._count.products)})</span>
              <div className="row-actions flex-wrap">
                <Button asChild variant="ghost" size="sm"><Link href={`/inventory?category=${c.id}`} replace scroll={false}>ویرایش</Link></Button>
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
        <Button asChild variant="secondary" size="md">
          <Link href="/inventory?category=new" replace scroll={false}>افزودن دسته</Link>
        </Button>
      </details>
      {!sp.product && !sp.receipt && !sp.model && (category || sp.category === 'new') && (
        <InventoryDialog error={err} title={category ? 'ویرایش دسته' : 'افزودن دسته'}>
          <ActionForm action={saveCategoryAction} className="toolbar" style={{ marginBottom: 0 }}>
            <input type="hidden" name="id" value={category?.id ?? ''} />
            <input className="input" name="name" defaultValue={category?.name ?? ''} aria-label="نام دسته" placeholder="نام دسته" required />
            <SubmitButton variant="default" size="md">{category ? 'ذخیره' : 'افزودن'}</SubmitButton>
            {category && <Button asChild variant="ghost" size="md"><Link href="/inventory" replace scroll={false}>انصراف</Link></Button>}
          </ActionForm>
        </InventoryDialog>
      )}

    </div>
  )
}
