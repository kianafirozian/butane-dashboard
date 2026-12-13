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
  const secondary = moreItems(isOwner)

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

  const badge = (href: string) =>
    href === '/cheques' && pendingCheques ? <span className="count">{pendingCheques.toLocaleString('fa-IR')}</span> : null

  const link = (i: Item, extra = '') => {
    const Icon = i.icon
    const on = p.startsWith(i.href)
    return (
      <Link
        key={i.href}
        href={i.href}
        className={'bn-item' + extra + (on ? ' on' : '')}
        aria-current={on ? 'page' : undefined}
      >
        <Icon size={22} aria-hidden="true" />
        <span>{i.label}</span>
        {badge(i.href)}
      </Link>
    )
  }

  return (
    <nav className="bottom-nav" aria-label="ناوبری اصلی" ref={ref}>
      <div className="bn-group">{primary.map((i) => link(i))}</div>
      <div className="bn-group bn-secondary">{secondary.map((i) => link(i))}</div>
      <button
        type="button"
        className={'bn-item bn-btn' + (open || secondary.some((i) => p.startsWith(i.href)) ? ' on' : '')}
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
          {secondary.map((i) => {
            const Icon = i.icon
            return (
              <Link
                key={i.href}
                href={i.href}
                role="menuitem"
                className={'sheet-item' + (p.startsWith(i.href) ? ' on' : '')}
              >
                <Icon size={20} aria-hidden="true" />
                <span>{i.label}</span>
                {badge(i.href)}
              </Link>
            )
          })}
        </div>
      ) : null}
    </nav>
  )
}
