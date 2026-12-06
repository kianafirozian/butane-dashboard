import { redirect } from 'next/navigation'
import { requireUser, clearSession } from '@/lib/auth'
import { db, cheques, count, eq } from '@butane/db'
import { Nav } from '@/components/Nav'
import { Toggles } from '@/components/Toggles'
import LogoutButton from '@/components/LogoutButton'
import { Flame } from '@/components/Logo'

async function logout() {
  'use server'
  await clearSession()
  redirect('/login')
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const [pending] = await db.select({ n: count() }).from(cheques).where(eq(cheques.status, 'PENDING'))
  const pendingCheques = pending?.n ?? 0

  return (
    <div className="app">
      <header className="hd">
        <div className="logo"><Flame /></div>
        <div className="brand">شعله<small>گاز و مخازن فیروزیان</small></div>
        <Toggles />
        <LogoutButton action={logout} />
      </header>
      <Nav isOwner={user.role === 'OWNER'} pendingCheques={pendingCheques} />
      <main>{children}</main>
    </div>
  )
}
