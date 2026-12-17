import { requireUser } from '@/lib/auth'
import { db, cheques, count, eq } from '@butane/db'
import { BottomNav } from '@/components/Nav'
import { Toggles } from '@/components/Toggles'
import { Flame } from '@/components/Logo'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const [pending] = await db.select({ n: count() }).from(cheques).where(eq(cheques.status, 'PENDING'))
  const pendingCheques = pending?.n ?? 0

  return (
    <div className="app">
      <header className="hd">
        <div className="logo"><Flame /></div>
        <div className="brand">بوتان<small>گاز و مخازن فیروزیان</small></div>
        <Toggles />
      </header>
      <main>{children}</main>
      <BottomNav isOwner={user.role === 'OWNER'} pendingCheques={pendingCheques} />
    </div>
  )
}
