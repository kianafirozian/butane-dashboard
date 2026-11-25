'use server'

import bcrypt from 'bcryptjs'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@butane/db'
import { requireOwner } from '@/lib/auth'

function s(v: FormDataEntryValue | null) {
  const str = String(v ?? '').trim()
  return str.length ? str : null
}

export async function createUserAction(formData: FormData) {
  await requireOwner()
  const phone = String(formData.get('phone') || '').replace(/\D/g, '')
  const password = String(formData.get('password') || '')
  if (!phone || password.length < 4) redirect('/users?error=phone')

  const existing = await prisma.user.findUnique({ where: { phone } })
  if (existing) redirect('/users?error=phone')

  await prisma.user.create({
    data: {
      phone,
      passwordHash: bcrypt.hashSync(password, 10),
      name: s(formData.get('name')),
      role: 'USER',
    },
  })
  revalidatePath('/users')
  redirect('/users')
}

export async function toggleUserActiveAction(formData: FormData) {
  const owner = await requireOwner()
  const id = Number(formData.get('id')) || 0
  if (!id) redirect('/users')

  const target = await prisma.user.findUnique({ where: { id } })
  if (!target || target.id === owner.id) redirect('/users')

  await prisma.user.update({ where: { id }, data: { active: !target.active } })
  revalidatePath('/users')
  redirect('/users')
}

export async function updateUserAction(formData: FormData) {
  await requireOwner()
  const id = Number(formData.get('id')) || 0
  const name = s(formData.get('name'))
  const phone = String(formData.get('phone') || '').replace(/\D/g, '')
  if (!id || !phone) redirect('/users?error=edit')
  const target = await prisma.user.findUnique({ where: { id } })
  if (!target || target.role === 'OWNER') redirect('/users')
  if (phone !== target.phone) {
    const existing = await prisma.user.findUnique({ where: { phone } })
    if (existing) redirect('/users?error=phone')
  }
  await prisma.user.update({ where: { id }, data: { name, phone } })
  revalidatePath('/users')
  redirect('/users')
}

export async function deleteUserAction(formData: FormData) {
  await requireOwner()
  const id = Number(formData.get('id')) || 0
  if (!id) redirect('/users')
  const target = await prisma.user.findUnique({ where: { id } })
  if (!target || target.role === 'OWNER') redirect('/users')
  await prisma.user.delete({ where: { id } })
  revalidatePath('/users')
  redirect('/users')
}

export async function resetPasswordAction(formData: FormData) {
  await requireOwner()
  const id = Number(formData.get('id')) || 0
  const newPass = String(formData.get('newPassword') || '')
  if (!id || newPass.length < 4) redirect('/users')

  await prisma.user.update({ where: { id }, data: { passwordHash: bcrypt.hashSync(newPass, 10) } })
  revalidatePath('/users')
  redirect('/users')
}
