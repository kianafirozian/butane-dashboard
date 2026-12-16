import { expect, test, vi } from 'vitest'
import { clients, db, eq, gasProviders, sales } from '@butane/db'
import { createGasSale, deleteGasProviderAction, saveGasProviderAction } from './actions'

vi.mock('@/lib/auth', () => ({ requireUser: async () => ({ id: 1, role: 'USER' }) }))
vi.mock('@/lib/settlement', () => ({ syncSettlement: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@/lib/form', async (orig) => ({ ...(await orig<typeof import('@/lib/form')>()), refreshAll: vi.fn() }))

const fd = (values: Record<string, string | number>) => {
  const form = new FormData()
  for (const [k, v] of Object.entries(values)) form.set(k, String(v))
  return form
}

test('migrations provide the initial gas choices without running the setup seed', () => {
  const providers = db.select().from(gasProviders).where(eq(gasProviders.active, true)).all()
  expect(providers.map(p => p.name).sort()).toEqual(['یزدی', 'نیما', 'اسفندیار'].sort())
})

test('a gas sale keeps its provider and the typed phone', async () => {
  const client = db.insert(clients).values({ name: 'مشتری گاز', phone: '09120000001' }).returning().get()
  const provider = db.insert(gasProviders).values({ name: 'یزدی تست' }).returning().get()
  await createGasSale({
    clientId: client.id, clientName: client.name, clientPhone: '۰۹۱۲-۰۰۰۰۰۳۴',
    kg: 10, rate: 1000, gasProviderId: provider.id,
  })
  expect(db.select().from(sales).where(eq(sales.gasProviderId, provider.id)).get()).toMatchObject({
    clientId: client.id, invoicePhone: '09120000034',
  })
})

test('a used provider is hidden and an unused one is deleted', async () => {
  const used = db.insert(gasProviders).values({ name: 'نیما تست' }).returning().get()
  const unused = db.insert(gasProviders).values({ name: 'اسفندیار تست' }).returning().get()
  const client = db.insert(clients).values({ name: 'مشتری چک', phone: '09120000002' }).returning().get()
  db.insert(sales).values({ clientId: client.id, type: 'GAS', gasProviderId: used.id }).run()

  await deleteGasProviderAction(fd({ id: used.id }))
  expect(db.select().from(gasProviders).where(eq(gasProviders.id, used.id)).get()?.active).toBe(false)

  await deleteGasProviderAction(fd({ id: unused.id }))
  expect(db.select().from(gasProviders).where(eq(gasProviders.id, unused.id)).get()).toBeUndefined()
})

test('adding a hidden provider name brings it back', async () => {
  const provider = db.insert(gasProviders).values({ name: 'برگشتی تست', active: false }).returning().get()
  await saveGasProviderAction(fd({ name: 'برگشتی تست' }))
  expect(db.select().from(gasProviders).where(eq(gasProviders.id, provider.id)).get()?.active).toBe(true)
})
