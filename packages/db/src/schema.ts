import { relations, sql } from 'drizzle-orm'
import { customType, index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

// Column types match the tables Prisma created, so existing data.db files keep working.
const datetime = customType<{ data: Date; driverData: number }>({
  dataType: () => 'DATETIME',
  toDriver: (d) => d.getTime(),
  fromDriver: (v) => new Date(Number(v)),
})
const bool = customType<{ data: boolean; driverData: number }>({
  dataType: () => 'BOOLEAN',
  toDriver: (b) => (b ? 1 : 0),
  fromDriver: (v) => Number(v) === 1,
})
const rial = customType<{ data: bigint; driverData: number | bigint }>({
  dataType: () => 'BIGINT',
  toDriver: (v) => v,
  fromDriver: (v) => BigInt(v),
})

const id = () => integer('id').primaryKey({ autoIncrement: true })
// No SQL default: CURRENT_TIMESTAMP would store text, but rows must hold epoch milliseconds.
const now = (name: string) => datetime(name).notNull().$defaultFn(() => new Date())

export const users = sqliteTable('User', {
  id: id(),
  phone: text('phone').notNull(),
  passwordHash: text('passwordHash').notNull(),
  name: text('name'),
  role: text('role', { enum: ['OWNER', 'USER'] }).notNull().default('USER'),
  active: bool('active').notNull().default(sql`true`),
  // Bumped on password reset and deactivation; old cookies stop matching.
  sessionVersion: integer('sessionVersion').notNull().default(0),
  createdAt: now('createdAt'),
}, (t) => [uniqueIndex('User_phone_key').on(t.phone)])

// Failed sign-ins by phone and by address, for the login rate limit.
export const loginAttempts = sqliteTable('LoginAttempt', {
  id: id(),
  key: text('key').notNull(),
  at: now('at'),
}, (t) => [index('LoginAttempt_key_at').on(t.key, t.at)])

export const categories = sqliteTable('Category', {
  id: id(),
  name: text('name').notNull(),
  isSystem: bool('isSystem').notNull().default(sql`false`),
}, (t) => [uniqueIndex('Category_name_key').on(t.name)])

export const tankModels = sqliteTable('TankModel', {
  id: id(),
  name: text('name').notNull(),
  brand: text('brand'),
  usage: text('usage'),
  capacity: text('capacity'),
  note: text('note'),
})

export const products = sqliteTable('Product', {
  id: id(),
  name: text('name').notNull(),
  categoryId: integer('categoryId').notNull().references(() => categories.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  tankModelId: integer('tankModelId').references(() => tankModels.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  salePrice: rial('salePrice').notNull().default(sql`0`),
  purchasePrice: rial('purchasePrice'),
  stock: integer('stock').notNull().default(0),
  lowStock: integer('lowStock').notNull().default(3),
  isService: bool('isService').notNull().default(sql`false`),
  active: bool('active').notNull().default(sql`true`),
  createdAt: now('createdAt'),
})

export const clients = sqliteTable('Client', {
  id: id(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  phone2: text('phone2'),
  region: text('region'),
  address: text('address'),
  tankModelId: integer('tankModelId').references(() => tankModels.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  tankCapacity: text('tankCapacity'),
  note: text('note'),
  // Balance before using the app: >0 owes, <0 in credit, 0 settled, NULL not set.
  openingBalance: rial('openingBalance'),
  active: bool('active').notNull().default(sql`true`),
  createdAt: now('createdAt'),
})

// Who supplied the gas; managed by hand from the sales page.
export const gasProviders = sqliteTable('GasProvider', {
  id: id(),
  name: text('name').notNull(),
  active: bool('active').notNull().default(sql`true`),
  createdAt: now('createdAt'),
}, (t) => [uniqueIndex('GasProvider_name_key').on(t.name)])

export const sales = sqliteTable('Sale', {
  id: id(),
  clientId: integer('clientId').notNull().references(() => clients.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  userId: integer('userId'),
  gasProviderId: integer('gasProviderId').references(() => gasProviders.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  type: text('type', { enum: ['GAS', 'PRODUCT', 'TANK', 'PACKAGE'] }).notNull(),
  date: now('date'),
  invoiceName: text('invoiceName'),
  invoicePhone: text('invoicePhone'),
  invoiceAddress: text('invoiceAddress'),
  gasKg: real('gasKg'),
  gasRate: rial('gasRate'),
  total: rial('total').notNull().default(sql`0`),
  note: text('note'),
  // GAS: REQUESTED | DELIVERED | SETTLED. PRODUCT invoices keep NULL.
  status: text('status', { enum: ['REQUESTED', 'DELIVERED', 'SETTLED'] }),
}, (t) => [
  index('Sale_clientId_idx').on(t.clientId),
  index('Sale_date_idx').on(t.date),
  index('Sale_type_status_idx').on(t.type, t.status),
  index('Sale_gasProviderId_idx').on(t.gasProviderId),
])

export const saleItems = sqliteTable('SaleItem', {
  id: id(),
  saleId: integer('saleId').notNull().references(() => sales.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  productId: integer('productId').references(() => products.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  name: text('name').notNull(),
  qty: real('qty').notNull().default(1),
  unitPrice: rial('unitPrice').notNull().default(sql`0`),
  lineTotal: rial('lineTotal').notNull().default(sql`0`),
}, (t) => [index('SaleItem_saleId_idx').on(t.saleId)])

export const cheques = sqliteTable('Cheque', {
  id: id(),
  clientId: integer('clientId').notNull().references(() => clients.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  saleId: integer('saleId').references(() => sales.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  amount: rial('amount').notNull(),
  dueDate: datetime('dueDate').notNull(),
  status: text('status', { enum: ['PENDING', 'CLEARED', 'BOUNCED'] }).notNull().default('PENDING'),
  note: text('note'),
  createdAt: now('createdAt'),
}, (t) => [
  index('Cheque_clientId_idx').on(t.clientId),
  index('Cheque_saleId_idx').on(t.saleId),
  index('Cheque_status_dueDate_idx').on(t.status, t.dueDate),
])

export const payments = sqliteTable('Payment', {
  id: id(),
  clientId: integer('clientId').notNull().references(() => clients.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  saleId: integer('saleId').references(() => sales.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  amount: rial('amount').notNull(),
  method: text('method', { enum: ['CASH', 'CHEQUE'] }).notNull().default('CASH'),
  // MANUAL: پرداخت دستی. SETTLEMENT: پرداخت خودکار تسویه فروش گاز
  kind: text('kind', { enum: ['MANUAL', 'SETTLEMENT'] }).notNull().default('MANUAL'),
  date: now('date'),
  note: text('note'),
  // Who entered it and when; older rows have NULL and can't be undone.
  userId: integer('userId').references(() => users.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  createdAt: datetime('createdAt').$defaultFn(() => new Date()),
}, (t) => [
  index('Payment_clientId_idx').on(t.clientId),
  index('Payment_saleId_idx').on(t.saleId),
  // One settlement per gas sale. Created in migration 0001; declared here so later migrations keep it.
  uniqueIndex('Payment_settlement_saleId_key').on(t.saleId).where(sql`kind = 'SETTLEMENT'`),
])

// Removed or changed money rows; detail holds the row as it was, in JSON.
export const auditLog = sqliteTable('AuditLog', {
  id: id(),
  at: now('at'),
  userId: integer('userId').references(() => users.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  action: text('action', { enum: ['PAYMENT_UNDO'] }).notNull(),
  entityId: integer('entityId'),
  detail: text('detail'),
}, (t) => [index('AuditLog_at_idx').on(t.at)])

export const stockMoves = sqliteTable('StockMove', {
  id: id(),
  productId: integer('productId').notNull().references(() => products.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  // فروش مرتبط؛ بعد از حذف فروش می‌ماند تا سابقه انبار از بین نرود
  saleId: integer('saleId').references(() => sales.id, { onDelete: 'set null', onUpdate: 'cascade' }),
  qty: integer('qty').notNull(),
  note: text('note'),
  createdAt: now('createdAt'),
}, (t) => [
  index('StockMove_productId_idx').on(t.productId),
  index('StockMove_saleId_idx').on(t.saleId),
])

export const categoriesRelations = relations(categories, ({ many }) => ({ products: many(products) }))
export const tankModelsRelations = relations(tankModels, ({ many }) => ({ clients: many(clients), products: many(products) }))
export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  tankModel: one(tankModels, { fields: [products.tankModelId], references: [tankModels.id] }),
  saleItems: many(saleItems),
  stockMoves: many(stockMoves),
}))
export const clientsRelations = relations(clients, ({ one, many }) => ({
  tankModel: one(tankModels, { fields: [clients.tankModelId], references: [tankModels.id] }),
  sales: many(sales),
  cheques: many(cheques),
  payments: many(payments),
}))
export const gasProvidersRelations = relations(gasProviders, ({ many }) => ({ sales: many(sales) }))
export const salesRelations = relations(sales, ({ one, many }) => ({
  client: one(clients, { fields: [sales.clientId], references: [clients.id] }),
  gasProvider: one(gasProviders, { fields: [sales.gasProviderId], references: [gasProviders.id] }),
  items: many(saleItems),
  cheques: many(cheques),
  payments: many(payments),
  stockMoves: many(stockMoves),
}))
export const saleItemsRelations = relations(saleItems, ({ one }) => ({
  sale: one(sales, { fields: [saleItems.saleId], references: [sales.id] }),
  product: one(products, { fields: [saleItems.productId], references: [products.id] }),
}))
export const chequesRelations = relations(cheques, ({ one }) => ({
  client: one(clients, { fields: [cheques.clientId], references: [clients.id] }),
  sale: one(sales, { fields: [cheques.saleId], references: [sales.id] }),
}))
export const paymentsRelations = relations(payments, ({ one }) => ({
  client: one(clients, { fields: [payments.clientId], references: [clients.id] }),
  sale: one(sales, { fields: [payments.saleId], references: [sales.id] }),
}))
export const stockMovesRelations = relations(stockMoves, ({ one }) => ({
  product: one(products, { fields: [stockMoves.productId], references: [products.id] }),
  sale: one(sales, { fields: [stockMoves.saleId], references: [sales.id] }),
}))

export type User = typeof users.$inferSelect
export type Client = typeof clients.$inferSelect
export type Sale = typeof sales.$inferSelect
export type Cheque = typeof cheques.$inferSelect
export type Product = typeof products.$inferSelect
