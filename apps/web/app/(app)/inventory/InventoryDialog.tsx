'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'

export default function InventoryDialog({ title, error, children }: { title: string; error: string | null; children: React.ReactNode }) {
  const router = useRouter()
  const alert = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (error) alert.current?.focus()
  }, [error])
  return (
    <Dialog open onOpenChange={(open) => {
      if (!open) router.replace('/inventory', { scroll: false })
    }}>
      <DialogContent dir="rtl" aria-describedby={undefined} className="max-h-[90dvh] grid-cols-1 [&_.field]:min-w-0 overflow-y-auto sm:max-w-[560px]">
        <DialogTitle className="pl-8">{title}</DialogTitle>
        {error && <div ref={alert} role="alert" tabIndex={-1} className="err">{error}</div>}
        {children}
      </DialogContent>
    </Dialog>
  )
}
