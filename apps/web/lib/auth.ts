import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { db, users, eq } from '@butane/db'
import { decodeSession, encodeSession } from './session'

const COOKIE = 'bd_session'

// در production بدون SESSION_SECRET اجرا نمی‌شود (جلوگیری از جعل نشست با کلید پیش‌فرض)
function getSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (secret) return secret
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET تنظیم نشده است')
  }
  return 'dev-secret-change-me'
}

export async function setSession(userId: number, sessionVersion: number) {
  const store = await cookies()
  store.set(COOKIE, encodeSession(getSecret(), userId, sessionVersion), {
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 30,
  })
}

export async function clearSession() {
  const store = await cookies()
  store.delete(COOKIE)
}

// Layout and page both ask; cache() makes it one cookie check and one query per request.
export const getSessionUser = cache(async () => {
  const c = (await cookies()).get(COOKIE)?.value
  if (!c) return null
  const session = decodeSession(getSecret(), c)
  if (!session) return null
  const user = await db.query.users.findFirst({ where: eq(users.id, session.userId) })
  if (!user || !user.active || user.sessionVersion !== session.sessionVersion) return null
  return user
})

export async function requireUser() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  return user
}

export async function requireOwner() {
  const user = await requireUser()
  if (user.role !== 'OWNER') redirect('/dashboard')
  return user
}
