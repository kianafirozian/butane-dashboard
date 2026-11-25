'use client'

import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'

export default function DeleteSaleButton({ id, action }: { id: number; action: (id: number) => Promise<void> }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button className="btn sm danger" type="button">حذف</button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>حذف فروش</AlertDialogTitle>
        <AlertDialogDescription>مطمئن هستید؟ این فروش با پرداخت‌ها و چک‌هایش کامل حذف می‌شود و قابل بازگشت نیست.</AlertDialogDescription>
        <div className="alert-actions">
          <AlertDialogCancel asChild>
            <button className="btn">خیر</button>
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <button className="btn danger" onClick={() => { void action(id) }}>بله، حذف کن</button>
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
