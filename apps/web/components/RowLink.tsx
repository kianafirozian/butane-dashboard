'use client'

import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

export default function RowLink({ href, children }: { href: string; children: ReactNode }) {
  const router = useRouter()
  return (
    <tr className="row" onClick={() => router.push(href)}>{children}</tr>
  )
}
