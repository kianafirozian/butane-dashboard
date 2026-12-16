import Link from 'next/link'
import { db, categories as tCategories, gasProviders as tGasProviders, products as tProducts, asc, eq } from '@butane/db'
import { rialToToman, todayJalaliStr } from '@butane/shared/format'
import { activeClients } from '@/lib/client-entry'
import { requireUser } from '@/lib/auth'
import GasForm from '@/components/GasForm'
import { invoiceLabels } from '@/lib/labels'
import FactorForm from '@/components/FactorForm'
import type { PickerProduct } from '@/components/FactorForm'

export default async function FactorCreatePage({ searchParams }: { searchParams: Promise<{ client?: string; type?: string }> }) {
  const user = await requireUser()
  const sp = await searchParams
  const type = sp.type === 'GAS' || sp.type === 'TANK' ? sp.type : 'PACKAGE'
  const today = todayJalaliStr()
  const clientId = Number(sp.client) || undefined

  const [clients, categories, providers] = await Promise.all([
    activeClients(),
    db.query.categories.findMany({ orderBy: asc(tCategories.id) }),
    db.query.gasProviders.findMany({ where: eq(tGasProviders.active, true), orderBy: asc(tGasProviders.name) }),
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
    <div className="fwrap">
      <nav className="filters" aria-label="نوع فاکتور">
        {(['GAS', 'TANK', 'PACKAGE'] as const).map((kind) => (
          <Link key={kind} className={type === kind ? 'on' : ''}
            href={`/factor?type=${kind}${clientId ? '&client=' + clientId : ''}`}>{invoiceLabels[kind]}</Link>
        ))}
      </nav>
      {type === 'GAS' ? (
        <GasForm date={today} clients={clients} providers={providers} defaultClientId={clientId} showInvoice />
      ) : type === 'TANK' && products.length === 0 ? (
        <div className="card">کالایی ثبت نشده. <Link className="link" href="/inventory">افزودن کالا در انبار</Link></div>
      ) : (
        <FactorForm date={today} key={type} type={type}
          clients={clients}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          products={products}
          defaultClientId={clientId}
          isOwner={user.role === 'OWNER'}
        />
      )}
    </div>
  )
}
