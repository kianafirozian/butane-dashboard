import { beforeEach, describe, expect, it } from 'vitest'
import { makeCheque, makeClient, makeInvoice, makePayment, makeSale, resetDb } from '@butane/db/src/test/factories'
import { clientTotals, computeBalances } from './balance'

beforeEach(() => resetDb())

async function balanceOf(clientId: number) {
  const t = await clientTotals(clientId)
  return t.saleSum - t.paySum - t.cheqSum
}

describe('which sales count', () => {
  it('counts an equipment invoice (PRODUCT, status NULL)', async () => {
    const c = makeClient()
    makeInvoice(c.id, BigInt(4_500_000))
    expect(await clientTotals(c.id)).toEqual({ saleSum: 4_500_000, paySum: 0, cheqSum: 0 })
    expect((await computeBalances()).get(c.id)).toBe(4_500_000)
  })

  it('skips a REQUESTED gas sale and counts DELIVERED and SETTLED', async () => {
    const c = makeClient()
    makeSale(c.id, BigInt(1_000), { status: 'REQUESTED' })
    makeSale(c.id, BigInt(20_000), { status: 'DELIVERED' })
    makeSale(c.id, BigInt(300_000), { status: 'SETTLED' })
    expect((await clientTotals(c.id)).saleSum).toBe(320_000)
    expect((await computeBalances()).get(c.id)).toBe(320_000)
  })

  it('leaves a client with only a REQUESTED sale out of the balances', async () => {
    const c = makeClient()
    makeSale(c.id, BigInt(1_000), { status: 'REQUESTED' })
    expect((await computeBalances()).has(c.id)).toBe(false)
    expect(await balanceOf(c.id)).toBe(0)
  })
})

describe('what subtracts', () => {
  it('subtracts cash payments and CLEARED cheques only', async () => {
    const c = makeClient()
    makeInvoice(c.id, BigInt(10_000_000))
    makePayment(c.id, BigInt(1_000_000))
    makeCheque(c.id, BigInt(2_000_000), { status: 'CLEARED' })
    makeCheque(c.id, BigInt(3_000_000), { status: 'PENDING' })
    makeCheque(c.id, BigInt(4_000_000), { status: 'BOUNCED' })
    expect(await clientTotals(c.id)).toEqual({ saleSum: 10_000_000, paySum: 1_000_000, cheqSum: 2_000_000 })
    expect((await computeBalances()).get(c.id)).toBe(7_000_000)
  })

  it('leaves a partial payment as debt', async () => {
    const c = makeClient()
    makeSale(c.id, BigInt(850_000))
    makePayment(c.id, BigInt(500_000))
    expect((await computeBalances()).get(c.id)).toBe(350_000)
  })

  it('shows overpayment as a negative balance (client in credit)', async () => {
    const c = makeClient()
    makeSale(c.id, BigInt(500_000))
    makePayment(c.id, BigInt(700_000))
    expect((await computeBalances()).get(c.id)).toBe(-200_000)
    expect(await balanceOf(c.id)).toBe(-200_000)
  })

  it('handles a client with only payments and cheques', async () => {
    const c = makeClient()
    makePayment(c.id, BigInt(120_000))
    makeCheque(c.id, BigInt(80_000), { status: 'CLEARED' })
    expect((await computeBalances()).get(c.id)).toBe(-200_000)
    expect(await clientTotals(c.id)).toEqual({ saleSum: 0, paySum: 120_000, cheqSum: 80_000 })
  })

  it('returns zeros for a client with no rows', async () => {
    const c = makeClient()
    expect(await clientTotals(c.id)).toEqual({ saleSum: 0, paySum: 0, cheqSum: 0 })
    expect((await computeBalances()).has(c.id)).toBe(false)
  })
})

describe('several clients', () => {
  it('keeps each client isolated and agrees with clientTotals', async () => {
    const a = makeClient()
    const b = makeClient()
    const c = makeClient()
    makeSale(a.id, BigInt(1_000_000))
    makeInvoice(a.id, BigInt(2_000_000))
    makePayment(a.id, BigInt(500_000))
    makeSale(b.id, BigInt(300_000), { status: 'SETTLED' })
    makeCheque(b.id, BigInt(300_000), { status: 'CLEARED' })
    makeCheque(b.id, BigInt(900_000), { status: 'BOUNCED' })
    makeSale(c.id, BigInt(50_000), { status: 'REQUESTED' })
    makePayment(c.id, BigInt(10_000))

    const all = await computeBalances()
    expect(Object.fromEntries(all)).toEqual({ [a.id]: 2_500_000, [b.id]: 0, [c.id]: -10_000 })
    for (const client of [a, b, c]) expect(await balanceOf(client.id)).toBe(all.get(client.id) ?? 0)
  })
})

describe('large amounts', () => {
  it('stay exact at 9,000,000,000,000 rial and beyond 2^31', async () => {
    const c = makeClient()
    const big = BigInt(9_000_000_000_000)
    makeInvoice(c.id, big)
    makeSale(c.id, big + BigInt(7))
    makePayment(c.id, BigInt(2) ** BigInt(31) + BigInt(1))
    makeCheque(c.id, BigInt(3), { status: 'CLEARED' })
    const expected = big * BigInt(2) + BigInt(7) - (BigInt(2) ** BigInt(31) + BigInt(1)) - BigInt(3)
    const got = (await computeBalances()).get(c.id)
    expect(BigInt(got ?? 0)).toBe(expected)
    expect(BigInt(await balanceOf(c.id))).toBe(expected)
    expect((await clientTotals(c.id)).saleSum).toBe(18_000_000_000_007)
  })
})
