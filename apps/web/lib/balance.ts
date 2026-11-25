import { prisma } from '@butane/db'

// بدهی هر مشتری = جمع فروش - جمع پرداخت‌های نقدی - چک‌های وصول‌شده
export async function computeBalances(): Promise<Map<number, number>> {
  const [salesG, payG, cheqG] = await Promise.all([
    prisma.sale.groupBy({ by: ['clientId'], _sum: { total: true }, where: { NOT: { status: 'REQUESTED' } } }),
    prisma.payment.groupBy({ by: ['clientId'], _sum: { amount: true } }),
    prisma.cheque.groupBy({ by: ['clientId'], where: { status: 'CLEARED' }, _sum: { amount: true } }),
  ])
  const bal = new Map<number, number>()
  for (const s of salesG) bal.set(s.clientId, (bal.get(s.clientId) || 0) + Number(s._sum.total || 0))
  for (const p of payG) bal.set(p.clientId, (bal.get(p.clientId) || 0) - Number(p._sum.amount || 0))
  for (const c of cheqG) bal.set(c.clientId, (bal.get(c.clientId) || 0) - Number(c._sum.amount || 0))
  return bal
}
