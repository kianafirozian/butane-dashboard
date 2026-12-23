import { db, tankModels as tTankModels, categories as tCategories, products as tProducts, asc, count, eq, sql } from '@butane/db'
import { requireUser } from '@/lib/auth'
import { PackagePlus, ArrowDownToLine } from 'lucide-react'
import InventoryList from './InventoryList'
import InventoryDialog from './InventoryDialog'
import ProductFields from './ProductFields'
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
import SubmitButton from '@/components/SubmitButton'
import ActionForm from '@/components/ActionForm'
import InventoryRowActions from './InventoryRowActions'
import { formatTehranRegistration } from './registration'
import styles from './inventory.module.css'

const ERRORS: Record<string, string> = {
  missing: 'نام را وارد کنید.',
  name: 'نام، دسته و قیمت را بررسی کنید.',
  stale: 'اطلاعات انبار تغییر کرده است. دوباره بررسی کنید.',
  cat: 'این دسته قبلاً وجود دارد',
  modelused: 'این مدل به مشتری یا کالایی وصل است.',
  catused: 'این دسته کالا دارد.',
  qty: 'تعداد را درست بنویسید.',
  datetime: 'تاریخ یا ساعت ثبت را درست وارد کنید.',
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ error?: string; product?: string; receipt?: string; model?: string; category?: string }> }) {
  await requireUser()
  const sp = await searchParams

  const [models, cats, products, perModel, perCat] = await Promise.all([
    db.query.tankModels.findMany({ orderBy: asc(tTankModels.id) }),
    db.query.categories.findMany({ orderBy: asc(tCategories.id) }),
    db.query.products.findMany({
      where: eq(tProducts.active, true),
      with: { category: true },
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
  const registeredAt = product?.createdAt ?? new Date()
  const defaultRegistered = formatTehranRegistration(registeredAt)
  const defaultRegisteredDate = defaultRegistered.date
  const defaultRegisteredTime = defaultRegistered.time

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
        id: p.id, name: p.name, category: p.category.name,
        stock: p.stock, lowStock: p.lowStock, isService: p.isService, salePrice: String(p.salePrice),
        createdAt: p.createdAt.toISOString(),
      }))} />

      {(product || sp.product === 'new') && (
        <InventoryDialog error={err} title={product ? 'ویرایش کالا' : 'افزودن کالا'}>
          <ActionForm action={saveProductAction}>
            <input type="hidden" name="originalStock" value={product?.stock ?? 0} />
            <input type="hidden" name="id" value={product?.id ?? ''} />
            <ProductFields
              key={product?.id ?? 'new'}
              categories={categories.map((c) => ({ id: c.id, name: c.name }))}
              tankModels={tankModels.map((m) => ({ id: m.id, name: m.name }))}
              product={product ? {
                name: product.name,
                categoryId: product.categoryId,
                tankModelId: product.tankModelId,
                salePrice: product.salePrice ? String(rialToToman(product.salePrice)) : '',
                purchasePrice: product.purchasePrice ? String(rialToToman(product.purchasePrice)) : '',
                stock: product.stock,
                lowStock: product.lowStock,
                isService: product.isService,
              } : null}
              defaultRegisteredDate={defaultRegisteredDate}
              defaultRegisteredTime={defaultRegisteredTime}
            />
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
          <table className={styles.models}>
            <thead><tr><th>مدل</th><th>برند</th><th>کاربری</th><th>ظرفیت</th><th className="num">کالا</th><th></th></tr></thead>
            <tbody>
              {tankModels.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}</td>
                  <td data-label="برند">{m.brand || ''}</td>
                  <td data-label="کاربری">{m.usage || ''}</td>
                  <td data-label="ظرفیت">{m.capacity || ''}</td>
                  <td className="num" data-label="کالا">{faNum(m._count.products)}</td>
                  <td>
                    <InventoryRowActions id={m.id} name={m.name} editHref={`/inventory?model=${m.id}`}
                      deleteAction={deleteTankModelAction} deleteTitle="حذف مدل مخزن"
                      deleteDescription={`مدل «${m.name}» حذف شود؟`} />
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
              <InventoryRowActions id={c.id} name={c.name} editHref={`/inventory?category=${c.id}`}
                deleteAction={deleteCategoryAction} deleteTitle="حذف دسته"
                deleteDescription={`دسته «${c.name}» حذف شود؟`} canDelete={!catCount.has(c.id)} />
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
