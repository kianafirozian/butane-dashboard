import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'شعله — مدیریت گاز و مخازن فیروزیان',
  description: 'مدیریت مشتری‌ها، فروش گاز، مخازن و تجهیزات',
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
}

const themeScript = `try{if(localStorage.getItem('bd_theme')==='light')document.documentElement.classList.add('light')}catch(e){}`
const swScript = `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="dark">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: swScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
