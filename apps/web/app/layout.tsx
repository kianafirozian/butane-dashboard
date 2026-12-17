import './globals.css'
import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'بوتان',
  description: 'مدیریت مشتری‌ها، فروش گاز، مخازن و تجهیزات',
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
}

// Tells phone browsers the page has its own dark theme, so they do not force one.
export const viewport: Viewport = { colorScheme: 'dark light' }

// Runs before paint so the saved theme never flashes.
const prefsScript = `try{var c=document.documentElement.classList;if(localStorage.getItem('bd_theme')==='light')c.add('light')}catch(e){}`
const swScript = `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}`

// A cached page may reference a chunk removed by a deployment. Retry once before any input.
const recoverScript = `(function(){
  function retry(event) {
    var script = event.target
    if (!(script instanceof HTMLScriptElement) || !navigator.onLine) return
    var url = new URL(script.src, location.href)
    if (url.origin !== location.origin || !url.pathname.startsWith('/_next/static/chunks/')) return
    try {
      var now = Date.now()
      if (now - Number(sessionStorage.getItem('bd_script_retry')) < 60000) return
      sessionStorage.setItem('bd_script_retry', String(now))
      location.reload()
    } catch {}
  }
  window.addEventListener('error', retry, true)
  function stop() { window.removeEventListener('error', retry, true) }
  window.addEventListener('input', stop, { once: true, capture: true })
  window.addEventListener('load', stop, { once: true })
})()`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: recoverScript }} />
        <script dangerouslySetInnerHTML={{ __html: prefsScript }} />
        <script dangerouslySetInnerHTML={{ __html: swScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
