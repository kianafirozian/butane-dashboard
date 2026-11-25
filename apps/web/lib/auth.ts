import crypto from 'crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { prisma } from '@butane/db'

const SECRET = process.env.SESSION_SECRET || 'dev-secret-change-me'
const COOKIE = 'bd_session'

function sign(s: string) {
  return crypto.createHmac('sha256', SECRET).update(s).digest('base64url')
}

export async function setSession(userId: number) {
  const value = `${userId}.${sign(String(userId))}`
  cookies().set(COOKIE, value, {
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 30,
  })
}

export async function clearSession() {
  cookies().delete(COOKIE)
}

export async function getSessionUser() {
  const c = cookies().get(COOKIE)?.value
  if (!c) return null
  const [id, sig] = c.split('.')
  if (!id || !sig || sign(id) !== sig) return null
  const user = await prisma.user.findUnique({ where: { id: Number(id) } })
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
