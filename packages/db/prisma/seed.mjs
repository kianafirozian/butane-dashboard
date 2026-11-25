import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const phone = process.env.OWNER_PHONE || '09120000000'
  const password = process.env.OWNER_PASSWORD || '12345678'
  await prisma.user.upsert({
    where: { phone },
    update: { role: 'OWNER', active: true },
    create: { phone, passwordHash: bcrypt.hashSync(password, 10), name: 'کیانا', role: 'OWNER' },
  })

  const familyPhones = (process.env.FAMILY_PHONES || '').split(',').map((p) => p.trim()).filter(Boolean)
  for (const fp of familyPhones) {
    await prisma.user.upsert({
      where: { phone: fp },
      update: { active: true },
      create: { phone: fp, passwordHash: bcrypt.hashSync(password, 10), role: 'USER' },
    })
  }

  const stale = await prisma.user.findMany({ where: { role: 'OWNER', phone: { not: phone } } })
  for (const s of stale) {
    await prisma.user.update({ where: { id: s.id }, data: { active: false } })
  }

  const cats = [
    { name: 'مخازن', isSystem: true },
    { name: 'پکیج', isSystem: true },
    { name: 'لوازم', isSystem: true },
  ]
  for (const c of cats) {
    await prisma.category.upsert({ where: { name: c.name }, update: {}, create: c })
  }

  const models = [
    { name: 'مخزن ۴ تن', brand: 'اسه صنعت', usage: 'صنعتی', capacity: '۴۰۰۰ لیتر' },
    { name: 'مخزن ۲ تن', brand: 'شجاعی', usage: 'خانگی/تجاری', capacity: '۲۰۰۰ لیتر' },
    { name: 'مخزن ۵۰۰ گالنی', brand: null, usage: 'خانگی', capacity: '۵۰۰ گالن' },
    { name: 'مخزن ۱۰۰۰ گالنی', brand: null, usage: 'خانگی', capacity: '۱۰۰۰ گالن' },
  ]
  for (const m of models) {
    const existing = await prisma.tankModel.findFirst({ where: { name: m.name } })
    if (!existing) await prisma.tankModel.create({ data: m })
  }

  console.log('Seed done. Owner:', phone)
}

main().catch((e) => { console.error(e); process.exit(1) }).finally(() => prisma.$disconnect())
