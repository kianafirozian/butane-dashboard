'use server'

import bcrypt from 'bcryptjs'
import { redirect } from 'next/navigation'
import { db, eq, users } from '@butane/db'
import { setSession } from '@/lib/auth'

export async function loginAction(formData: FormData) {
  const phone = String(formData.get('phone') || '').replace(/\D/g, '')
  const password = String(formData.get('password') || '')
  const user = await db.query.users.findFirst({ where: eq(users.phone, phone) })
  if (!user || !user.active || !bcrypt.compareSync(password, user.passwordHash)) {
    redirect('/login?error=1')
  }
  await setSession(user.id)
  redirect('/dashboard')
}
