import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'شعله',
  description: 'مدیریت مشتری‌ها، فروش گاز، مخازن و تجهیزات',
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
}

// Runs before paint so the saved theme and money unit never flash.
const prefsScript = `try{var c=document.documentElement.classList;if(localStorage.getItem('bd_theme')==='light')c.add('light');if(localStorage.getItem('bd_unit')==='toman')c.add('toman')}catch(e){}`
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
