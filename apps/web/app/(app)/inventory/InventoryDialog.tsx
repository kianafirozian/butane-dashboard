'use client'

import { useRouter } from 'next/navigation'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'

export default function InventoryDialog({ title, children }: { title: string; children: React.ReactNode }) {
  const router = useRouter()
  return (
    <Dialog open onOpenChange={(open) => {
      if (!open) router.replace('/inventory', { scroll: false })
    }}>
      <DialogContent dir="rtl" aria-describedby={undefined} className="max-h-[90dvh] grid-cols-1 [&_.field]:min-w-0 overflow-y-auto sm:max-w-[560px]">
        <DialogTitle className="pl-8">{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}
