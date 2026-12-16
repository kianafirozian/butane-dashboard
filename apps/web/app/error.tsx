'use client'

import { Button } from '@/components/ui/button'

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <main className="card">
      <h3>صفحه باز نشد.</h3>
      <div className="row-actions">
        <Button onClick={reset}>تلاش دوباره</Button>
        <Button variant="secondary" onClick={() => window.location.reload()}>بارگیری مجدد</Button>
      </div>
    </main>
  )
}
