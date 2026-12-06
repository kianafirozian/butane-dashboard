'use client'

import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'

const dangerFilled = 'bg-destructive border-destructive text-white hover:border-destructive hover:bg-destructive/90'

export default function DeleteSaleButton({ id, action }: { id: number; action: (id: number) => Promise<void> }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" size="sm">حذف</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>حذف فروش</AlertDialogTitle>
          <AlertDialogDescription>مطمئن هستید؟ این فروش با پرداخت‌ها و چک‌هایش کامل حذف می‌شود و قابل بازگشت نیست.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>خیر</AlertDialogCancel>
          <AlertDialogAction className={dangerFilled} onClick={() => { void action(id) }}>بله، حذف کن</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
