'use client'

import { useEffect, useState } from 'react'

export function Toggles() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [unit, setUnit] = useState<'toman' | 'rial'>('rial')

  useEffect(() => {
    const t = localStorage.getItem('bd_theme')
    if (t === 'light') setTheme('light')
    const u = localStorage.getItem('bd_unit')
    if (u === 'rial') setUnit('rial')
  }, [])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.classList.toggle('light', next === 'light')
    localStorage.setItem('bd_theme', next)
  }

  const applyUnit = (next: 'toman' | 'rial') => {
    if (next === unit) return
    setUnit(next)
    localStorage.setItem('bd_unit', next)
    window.dispatchEvent(new Event('unit-change'))
  }

  return (
    <div className="hd-actions">
      <div className="segmini" role="group" aria-label="واحد پول">
        <button type="button" className={unit === 'toman' ? 'on' : ''} onClick={() => applyUnit('toman')}>تومان</button>
        <button type="button" className={unit === 'rial' ? 'on' : ''} onClick={() => applyUnit('rial')}>ریال</button>
      </div>
      <button className="icon-btn" onClick={toggleTheme} title={theme === 'dark' ? 'رفتن به حالت روشن' : 'رفتن به حالت تاریک'} aria-label="تغییر تم">
        {theme === 'dark' ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        )}
      </button>
    </div>
  )
}
