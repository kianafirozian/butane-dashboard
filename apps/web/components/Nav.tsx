'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Banknote, FileText, Flame, LayoutDashboard, LogOut, Menu, Package, TrendingUp, UserCog, Users, type LucideIcon } from 'lucide-react'
import { logoutAction } from '@/app/login/actions'
import { ConfirmDialog } from '@/components/ConfirmSubmit'

type Item = { href: string; label: string; icon: LucideIcon }

const primary: Item[] = [
  { href: '/dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { href: '/clients', label: 'مشتری‌ها', icon: Users },
  { href: '/sales', label: 'فروش گاز', icon: Flame },
  { href: '/factor', label: 'فاکتور', icon: FileText },
]

function moreItems(isOwner: boolean): Item[] {
  const items: Item[] = [
    { href: '/cheques', label: 'چک‌ها', icon: Banknote },
    { href: '/inventory', label: 'انبار', icon: Package },
    { href: '/income', label: 'درآمد', icon: TrendingUp },
  ]
  if (isOwner) items.push({ href: '/users', label: 'کاربران', icon: UserCog })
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
      const t = e.target as Element
      // The logout dialog is portalled outside the nav; clicks inside it must not close the sheet.
      if (ref.current && !ref.current.contains(t) && !t.closest?.('[role="alertdialog"]')) setOpen(false)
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

  const logout = (className: string, size: number) => (
    <ConfirmDialog
      trigger={
        <button type="button" className={className}>
          <LogOut size={size} aria-hidden="true" />
          <span>خروج</span>
        </button>
      }
      title="خروج از حساب"
      description="از حساب خارج می‌شوید."
      confirmLabel="خروج"
      onConfirm={() => { void logoutAction() }}
      tone="primary"
    />
  )

  return (
    <nav className="bottom-nav" aria-label="ناوبری اصلی" ref={ref}>
      <div className="bn-group">{primary.map((i) => link(i))}</div>
      <div className="bn-group bn-secondary">
        {secondary.map((i) => link(i))}
        {logout('bn-item bn-btn bn-logout', 22)}
      </div>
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
          {logout('sheet-item sheet-btn', 20)}
        </div>
      ) : null}
    </nav>
  )
}
