'use server'

import bcrypt from 'bcryptjs'
import { redirect } from 'next/navigation'
import { and, db, eq, users } from '@butane/db'
import { requireOwner } from '@/lib/auth'
import { mustAffect, refreshAll, str } from '@/lib/form'
import { normalizePhone } from '@butane/shared/format'

export async function createUserAction(formData: FormData) {
  await requireOwner()
  const phone = normalizePhone(formData.get('phone'))
  const password = String(formData.get('password') || '')
  if (!phone || password.length < 8) redirect('/users?error=phone')

  const existing = await db.query.users.findFirst({ where: eq(users.phone, phone) })
  if (existing) redirect('/users?error=phone')

  await db.insert(users).values({
    phone,
    passwordHash: bcrypt.hashSync(password, 10),
    name: str(formData.get('name')),
    role: 'USER',
  })
  refreshAll()
  redirect('/users')
}

export async function toggleUserActiveAction(formData: FormData) {
  await requireOwner()
  const id = Number(formData.get('id')) || 0
  if (!id) redirect('/users')

  const target = await db.query.users.findFirst({ where: eq(users.id, id) })
  if (!target || target.role === 'OWNER') redirect('/users')

  // A bumped version means an old cookie cannot come back after re-activation.
  await db
    .update(users)
    .set({ active: !target.active, sessionVersion: target.sessionVersion + 1 })
    .where(and(eq(users.id, id), eq(users.role, 'USER')))
  refreshAll()
  redirect('/users')
}

export async function updateUserAction(formData: FormData) {
  await requireOwner()
  const id = Number(formData.get('id')) || 0
  const name = str(formData.get('name'))
  const phone = normalizePhone(formData.get('phone'))
  if (!id || !phone) redirect('/users?error=edit')
  const target = await db.query.users.findFirst({ where: eq(users.id, id) })
  if (!target || target.role === 'OWNER') redirect('/users')
  if (phone !== target.phone) {
    const existing = await db.query.users.findFirst({ where: eq(users.phone, phone) })
    if (existing) redirect('/users?error=phone')
  }
  await db.update(users).set({ name, phone }).where(and(eq(users.id, id), eq(users.role, 'USER')))
  refreshAll()
  redirect('/users')
}

export async function deleteUserAction(formData: FormData) {
  await requireOwner()
  const id = Number(formData.get('id')) || 0
  if (!id) redirect('/users')
  const target = await db.query.users.findFirst({ where: eq(users.id, id) })
  if (!target || target.role === 'OWNER') redirect('/users')
  await db.delete(users).where(and(eq(users.id, id), eq(users.role, 'USER')))
  refreshAll()
  redirect('/users')
}

export async function resetPasswordAction(formData: FormData) {
  await requireOwner()
  const id = Number(formData.get('id')) || 0
  const newPass = String(formData.get('newPassword') || '')
  if (!id || newPass.length < 8) redirect('/users?error=password')
  const target = await db.query.users.findFirst({ where: eq(users.id, id) })
  if (!target || target.role === 'OWNER') redirect('/users')

  // Bumping the version logs the user out of every other device.
  mustAffect(
    await db
      .update(users)
      .set({ passwordHash: bcrypt.hashSync(newPass, 10), sessionVersion: target.sessionVersion + 1 })
      .where(and(eq(users.id, id), eq(users.role, 'USER'))),
  )
  refreshAll()
  redirect('/users')
}
