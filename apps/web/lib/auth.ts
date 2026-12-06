import crypto from 'crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { db, users, eq } from '@butane/db'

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

function sign(s: string) {
  return crypto.createHmac('sha256', getSecret()).update(s).digest('base64url')
}

export async function setSession(userId: number) {
  const value = `${userId}.${sign(String(userId))}`
  const store = await cookies()
  store.set(COOKIE, value, {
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

export async function getSessionUser() {
  const c = (await cookies()).get(COOKIE)?.value
  if (!c) return null
  const [id, sig] = c.split('.')
  if (!id || !sig || sign(id) !== sig) return null
  const user = await db.query.users.findFirst({ where: eq(users.id, Number(id)) })
  if (!user || !user.active) return null
  return user
}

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
