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

export default function LogoutButton({ action }: { action: () => Promise<void> }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button className="chip" title="خروج از حساب" aria-label="خروج">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18.36 6.64a9 9 0 1 1-12.73 0M12 2v10" />
          </svg>
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>خروج از حساب</AlertDialogTitle>
        <AlertDialogDescription>مطمئن هستید می‌خواهید خارج شوید؟</AlertDialogDescription>
        <div className="alert-actions">
          <AlertDialogCancel asChild>
            <button className="btn">خیر</button>
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <button className="btn danger" onClick={() => { void action() }}>بله، خارج شو</button>
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
