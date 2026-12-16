import './globals.css'
import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'شعله',
  description: 'مدیریت مشتری‌ها، فروش گاز، مخازن و تجهیزات',
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
}

// Tells phone browsers the page has its own dark theme, so they do not force one.
export const viewport: Viewport = { colorScheme: 'dark light' }

// Runs before paint so the saved theme never flashes.
const prefsScript = `try{var c=document.documentElement.classList;if(localStorage.getItem('bd_theme')==='light')c.add('light')}catch(e){}`
const swScript = `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: prefsScript }} />
        <script dangerouslySetInnerHTML={{ __html: swScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
