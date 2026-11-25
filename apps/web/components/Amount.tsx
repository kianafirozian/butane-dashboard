'use client'

import { useEffect, useState } from 'react'

const faNum = (n: number) => n.toLocaleString('fa-IR')

export default function Amount({ rial, className }: { rial: number | bigint; className?: string }) {
  const [unit, setUnit] = useState<'toman' | 'rial'>('rial')
  useEffect(() => {
    const saved = localStorage.getItem('bd_unit')
    if (saved === 'rial' || saved === 'toman') setUnit(saved)
    const h = () => {
      const u = localStorage.getItem('bd_unit')
      setUnit(u === 'rial' ? 'rial' : 'toman')
    }
    window.addEventListener('unit-change', h)
    return () => window.removeEventListener('unit-change', h)
  }, [])
  const v = Number(rial)
  const val = unit === 'toman' ? Math.round(v / 10) : v
  return (
    <span className={`amount ${className || ''}`} suppressHydrationWarning>
      {faNum(val)}
    </span>
  )
}
