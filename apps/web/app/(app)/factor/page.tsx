import Link from 'next/link'
import { prisma } from '@butane/db'
import { requireUser } from '@/lib/auth'
import FactorForm from '@/components/FactorForm'
import type { PickerProduct } from '@/components/FactorForm'

export default async function FactorCreatePage({ searchParams }: { searchParams: { client?: string } }) {
  await requireUser()

  const [clients, categories] = await Promise.all([
    prisma.client.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, phone: true, region: true } }),
    prisma.category.findMany({ orderBy: { id: 'asc' } }),
  ])
  const catMap = new Map(categories.map((c) => [c.id, c.name]))
  const productsRaw = await prisma.product.findMany({
    where: { active: true },
    include: { tankModel: true },
    orderBy: { name: 'asc' },
  })
  const products: PickerProduct[] = productsRaw.map((p) => ({
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    categoryName: catMap.get(p.categoryId) || '—',
    tankModelName: p.tankModel ? p.tankModel.name : null,
    salePrice: Number(p.salePrice),
    stock: p.stock,
    isService: p.isService,
  }))

  return (
    <div>
      <div className="toolbar">
        <Link className="btn ghost" href="/dashboard">→ بازگشت</Link>
        <span style={{ flex: 1 }} />
        <Link className="btn" href="/inventory">+ افزودن کالا / دسته جدید</Link>
      </div>
      {clients.length === 0 ? (
        <div className="card">هنوز مشتری‌ای ثبت نشده است — اول <Link href="/clients/new">مشتری جدید</Link> بسازید.</div>
      ) : products.length === 0 ? (
        <div className="card">هنوز کالایی در کاتالوگ نیست — از تب <Link href="/inventory">مخازن و انبار</Link> کالا اضافه کنید.</div>
      ) : (
        <FactorForm
          clients={clients}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          products={products}
          defaultClientId={Number(searchParams.client) || undefined}
        />
      )}
    </div>
  )
}
