import { asc, clients, db, eq, type Tx } from '@butane/db'
import { enDigits, fmtJFa, normalizeFa, normalizePhone, parseJalali } from '@butane/shared/format'

export type ClientEntry = { clientId?: number; clientName?: string; clientAddress?: string; clientPhone?: string }

export function activeClients() {
  return db.select({
    id: clients.id, name: clients.name, phone: clients.phone, address: clients.address, region: clients.region,
  }).from(clients).where(eq(clients.active, true)).orderBy(asc(clients.name)).all()
}

export function invoiceDate(input?: string) {
  const now = new Date()
  if (input === undefined) return now
  const value = enDigits(input.trim())
  if (!/^\d{4}[/.-]\d{1,2}[/.-]\d{1,2}$/.test(value)) return null
  const date = parseJalali(value)
  return date && fmtJFa(date) === fmtJFa(now) ? now : date
}

// An existing account is linked only by explicit ID. Names alone are not unique.
export function resolveClient(tx: Tx, entry: ClientEntry) {
  const name = normalizeFa(entry.clientName)
  const phone = normalizePhone(entry.clientPhone)
  const address = normalizeFa(entry.clientAddress)
  if (entry.clientId) {
    const client = tx.select().from(clients).where(eq(clients.id, entry.clientId)).get()
    if (!client?.active || (name && normalizeFa(client.name) !== name)) return null
    return {
      clientId: client.id,
      invoiceName: client.name,
      invoicePhone: entry.clientPhone === undefined ? client.phone : phone,
      invoiceAddress: entry.clientAddress === undefined ? client.address ?? client.region ?? '' : address,
    }
  }
  if (!name) return null
  const client = tx.insert(clients).values({ name, phone, address: address || null }).returning({ id: clients.id }).get()
  return { clientId: client.id, invoiceName: name, invoicePhone: phone, invoiceAddress: address }
}
