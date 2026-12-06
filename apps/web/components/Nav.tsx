'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function Nav({ isOwner, pendingCheques }: { isOwner: boolean; pendingCheques?: number }) {
  const p = usePathname()
  const items: { href: string; label: string }[] = [
    { href: '/dashboard', label: 'داشبورد' },
    { href: '/clients', label: 'مشتری‌ها' },
    { href: '/sales', label: 'فروش گاز' },
    { href: '/factor', label: 'فاکتور' },
    { href: '/cheques', label: 'چک‌ها' },
    { href: '/inventory', label: 'انبار' },
  ]
  if (isOwner) items.push({ href: '/users', label: 'کاربران' })
  items.push({ href: '/income', label: 'درآمد' })

  return (
    <div className="tabs">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={'tab' + (p.startsWith(i.href) ? ' on' : '')}>
          {i.label}
          {i.href === '/cheques' && pendingCheques ? <span className="count">{pendingCheques.toLocaleString('fa-IR')}</span> : null}
        </Link>
      ))}
    </div>
  )
}
