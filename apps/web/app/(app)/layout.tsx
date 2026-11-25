import { redirect } from 'next/navigation'
import { requireUser, clearSession } from '@/lib/auth'
import { prisma } from '@butane/db'
import { Nav } from '@/components/Nav'
import { Toggles } from '@/components/Toggles'
import LogoutButton from '@/components/LogoutButton'

async function logout() {
  'use server'
  await clearSession()
  redirect('/login')
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const pendingCheques = await prisma.cheque.count({ where: { status: 'PENDING' } })

  return (
    <div className="app">
      <header className="hd">
        <div className="logo">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M12 2c1 4-4 5.5-4 10a4 4 0 0 0 8 0c0-2-1-3-1.5-4-.4 1.4-1.6 1.8-2 1.6.7-1.4.4-3.4-.5-7.6z" fill="#fff" />
            <path d="M12 22c-4 0-7-2.8-7-7 0-2 1-3.7 2-4.7 0 1.2.6 2.2 1.5 2.7C8 15.5 9 17 12 17s4-1.5 4.5-4c.9-.5 1.5-1.5 1.5-2.7 1 1 2 2.7 2 4.7 0 4.2-3 7-7 7z" fill="#fff" opacity=".55" />
          </svg>
        </div>
        <div className="brand">شعله<small>مدیریت گاز و مخازن فیروزیان</small></div>
        <Toggles />
        <LogoutButton action={logout} />
      </header>
      <Nav isOwner={user.role === 'OWNER'} pendingCheques={pendingCheques} />
      <main>{children}</main>
    </div>
  )
}
