import Link from 'next/link'
import { db, clients as tClients, categories as tCategories, products as tProducts, asc, eq } from '@butane/db'
import { rialToToman } from '@butane/shared/format'
import { requireUser } from '@/lib/auth'
import FactorForm from '@/components/FactorForm'
import type { PickerProduct } from '@/components/FactorForm'

export default async function FactorCreatePage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const sp = await searchParams
  const user = await requireUser()

  const [clients, categories] = await Promise.all([
    db.select({ id: tClients.id, name: tClients.name, phone: tClients.phone, region: tClients.region }).from(tClients).where(eq(tClients.active, true)).orderBy(asc(tClients.name)),
    db.query.categories.findMany({ orderBy: asc(tCategories.id) }),
  ])
  const catMap = new Map(categories.map((c) => [c.id, c.name]))
  const productsRaw = await db.query.products.findMany({
    where: eq(tProducts.active, true),
    with: { tankModel: true },
    orderBy: asc(tProducts.name),
  })
  const products: PickerProduct[] = productsRaw.map((p) => ({
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    categoryName: catMap.get(p.categoryId) || '',
    tankModelName: p.tankModel ? p.tankModel.name : null,
    salePrice: Number(rialToToman(p.salePrice)),
    stock: p.stock,
    isService: p.isService,
  }))

  return (
    <div>
      {clients.length === 0 ? (
        <div className="card">مشتری‌ای ثبت نشده. <Link className="link" href="/clients/new">مشتری جدید</Link></div>
      ) : products.length === 0 ? (
        <div className="card">کالایی ثبت نشده. <Link className="link" href="/inventory">افزودن کالا در انبار</Link></div>
      ) : (
        <FactorForm
          clients={clients}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          products={products}
          defaultClientId={Number(sp.client) || undefined}
          isOwner={user.role === 'OWNER'}
        />
      )}
    </div>
  )
}
