'use client'

import { useEffect, useState } from 'react'

const faNum = (n: number | bigint) => n.toLocaleString('fa-IR')
const TEN = BigInt(10)
// تقسیم صحیح کف‌گردان، معادل Math.round(v / 10) برای تومان ولی دقیق روی bigint
const roundDiv10 = (v: bigint) => {
  const q = (v + BigInt(5)) / TEN
  return (v + BigInt(5)) % TEN !== BigInt(0) && v + BigInt(5) < BigInt(0) ? q - BigInt(1) : q
}

export default function Amount({ rial, className, withUnit }: { rial: number | bigint; className?: string; withUnit?: boolean }) {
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
  const v = typeof rial === 'bigint' ? rial : BigInt(Math.round(rial))
  const val = unit === 'toman' ? roundDiv10(v) : v
  return (
    <span className={`amount ${className || ''}`} suppressHydrationWarning>
      {faNum(val)}
      {withUnit ? <span className="small"> {unit === 'toman' ? 'تومان' : 'ریال'}</span> : null}
    </span>
  )
}
