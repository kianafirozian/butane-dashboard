'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Banknote, Flame, LayoutDashboard, Menu, Package, Receipt, TrendingUp, Users, type LucideIcon } from 'lucide-react'

type Item = { href: string; label: string; icon: LucideIcon }

const primary: Item[] = [
  { href: '/dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { href: '/clients', label: 'مشتری‌ها', icon: Users },
  { href: '/sales', label: 'فروش گاز', icon: Flame },
  { href: '/factor', label: 'فاکتور', icon: Receipt },
]

function moreItems(isOwner: boolean): Item[] {
  const items: Item[] = [
    { href: '/cheques', label: 'چک‌ها', icon: Banknote },
    { href: '/inventory', label: 'انبار', icon: Package },
    { href: '/income', label: 'درآمد', icon: TrendingUp },
  ]
  if (isOwner) items.push({ href: '/users', label: 'کاربران', icon: Users })
  return items
}

export function BottomNav({ isOwner, pendingCheques }: { isOwner: boolean; pendingCheques?: number }) {
  const p = usePathname()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const items = moreItems(isOwner)
  const moreActive = items.some((i) => p.startsWith(i.href))

  useEffect(() => {
    setOpen(false)
  }, [p])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <nav className="bottom-nav" aria-label="ناوبری اصلی" ref={ref}>
      {primary.map((i) => {
        const Icon = i.icon
        const on = p.startsWith(i.href)
        return (
          <Link key={i.href} href={i.href} className={'bn-item' + (on ? ' on' : '')} aria-current={on ? 'page' : undefined}>
            <Icon size={22} aria-hidden="true" />
            <span>{i.label}</span>
          </Link>
        )
      })}
      <button
        type="button"
        className={'bn-item bn-btn' + (moreActive || open ? ' on' : '')}
        aria-label="منوی بیشتر"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Menu size={22} aria-hidden="true" />
        <span>بیشتر</span>
      </button>
      {open ? (
        <div className="menu-sheet" role="menu">
          {items.map((i) => {
            const Icon = i.icon
            const on = p.startsWith(i.href)
            return (
              <Link key={i.href} href={i.href} role="menuitem" className={'sheet-item' + (on ? ' on' : '')}>
                <Icon size={20} aria-hidden="true" />
                <span>{i.label}</span>
                {i.href === '/cheques' && pendingCheques ? (
                  <span className="count">{pendingCheques.toLocaleString('fa-IR')}</span>
                ) : null}
              </Link>
            )
          })}
        </div>
      ) : null}
    </nav>
  )
}
