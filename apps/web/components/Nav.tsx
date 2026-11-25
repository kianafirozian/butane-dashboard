'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function Nav({ isOwner, pendingCheques }: { isOwner: boolean; pendingCheques?: number }) {
  const p = usePathname()
  const items: { href: string; label: string }[] = [
    { href: '/dashboard', label: 'داشبورد' },
    { href: '/clients', label: 'مشتری‌ها' },
    { href: '/factor', label: 'فاکتور فروش' },
    { href: '/sales', label: 'ثبت فروش' },
    { href: '/cheques', label: 'چک‌ها' },
    { href: '/inventory', label: 'مخازن و انبار' },
  ]
  if (isOwner) items.push({ href: '/users', label: 'کاربران' })
  items.push({ href: '/income', label: 'درآمد' })

  return (
    <div className="tabs">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={'tab' + (p.startsWith(i.href) ? ' on' : '')}>
          {i.label}
          {i.href === '/cheques' && pendingCheques ? <span className="dot" /> : null}
        </Link>
      ))}
    </div>
  )
}
