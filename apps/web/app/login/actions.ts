'use server'

import bcrypt from 'bcryptjs'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { and, db, eq, gt, inArray, loginAttempts, lt, users } from '@butane/db'
import { clearSession, setSession } from '@/lib/auth'
import { normalizePhone } from '@butane/shared/format'

const WINDOW_MS = 15 * 60 * 1000
// Failed tries per phone and per address inside the window before sign-in is paused.
const MAX_FAILS = 8
// Compared when the phone is unknown, so both paths cost the same bcrypt time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10)

// Caddy appends the real address to X-Forwarded-For, so the last entry is the one to trust.
function clientIp(h: Headers) {
  const forwarded = h.get('x-forwarded-for')?.split(',').map((p) => p.trim()).filter(Boolean)
  return forwarded?.at(-1) ?? h.get('x-real-ip')?.trim() ?? ''
}

function recentFailures(key: string) {
  const since = new Date(Date.now() - WINDOW_MS)
  return db
    .select({ id: loginAttempts.id })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.key, key), gt(loginAttempts.at, since)))
    .all().length
}

function recordFailures(keys: string[]) {
  const since = new Date(Date.now() - WINDOW_MS)
  db.transaction((tx) => {
    tx.delete(loginAttempts).where(lt(loginAttempts.at, since)).run()
    for (const key of keys) tx.insert(loginAttempts).values({ key }).run()
  })
}

export async function loginAction(formData: FormData) {
  const phone = normalizePhone(formData.get('phone'))
  const password = String(formData.get('password') || '')
  const ip = clientIp(await headers())
  const keys = [`phone:${phone}`, ...(ip ? [`ip:${ip}`] : [])]

  if (keys.some((k) => recentFailures(k) >= MAX_FAILS)) redirect('/login?error=limit')

  const user = await db.query.users.findFirst({ where: eq(users.phone, phone) })
  const usable = user?.active ? user : null
  const ok = bcrypt.compareSync(password, usable?.passwordHash ?? DUMMY_HASH)
  if (!usable || !ok) {
    recordFailures(keys)
    redirect('/login?error=1')
  }

  db.delete(loginAttempts).where(inArray(loginAttempts.key, keys)).run()
  await setSession(usable.id, usable.sessionVersion)
  redirect('/dashboard')
}

export async function logoutAction() {
  await clearSession()
  redirect('/login')
}
