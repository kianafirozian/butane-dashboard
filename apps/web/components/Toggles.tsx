'use client'

import { useEffect, useState } from 'react'

type Unit = 'toman' | 'rial'

function save(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch {}
}

// Theme and unit live as classes on <html> (set by the inline script in app/layout.tsx).
export function Toggles() {
  const [light, setLight] = useState(false)
  const [unit, setUnit] = useState<Unit>('rial')

  useEffect(() => {
    const cl = document.documentElement.classList
    setLight(cl.contains('light'))
    setUnit(cl.contains('toman') ? 'toman' : 'rial')
  }, [])

  const toggleTheme = () => {
    const next = !light
    setLight(next)
    document.documentElement.classList.toggle('light', next)
    save('bd_theme', next ? 'light' : 'dark')
  }

  const applyUnit = (next: Unit) => {
    setUnit(next)
    document.documentElement.classList.toggle('toman', next === 'toman')
    save('bd_unit', next)
  }

  return (
    <div className="hd-actions">
      <div className="segmini" role="group" aria-label="واحد پول">
        <button type="button" aria-pressed={unit === 'toman'} className={unit === 'toman' ? 'on' : ''} onClick={() => applyUnit('toman')}>تومان</button>
        <button type="button" aria-pressed={unit === 'rial'} className={unit === 'rial' ? 'on' : ''} onClick={() => applyUnit('rial')}>ریال</button>
      </div>
      <button className="icon-btn" onClick={toggleTheme} title={light ? 'رفتن به حالت تاریک' : 'رفتن به حالت روشن'} aria-label="تغییر تم">
        {light ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
        )}
      </button>
    </div>
  )
}
