'use client'

import { useRef } from 'react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/lib/utils'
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

const legacyClass = 'bg-destructive border-destructive text-white hover:border-destructive hover:bg-destructive/90'
const legacyOnly = ['btn', 'sm', 'ghost', 'danger', 'primary', 'block']

// Submits the surrounding <form> only after the user confirms.
export default function ConfirmSubmit({
  label,
  title,
  description,
  confirmLabel = 'بله',
  variant,
  size,
  className,
}: {
  label: string
  title: string
  description: string
  confirmLabel?: string
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  className?: string
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const legacy = (className ?? '').split(/\s+/).filter(Boolean)
  const extra = legacy.filter((c) => !legacyOnly.includes(c))
  const triggerVariant = variant ?? (legacy.includes('ghost') ? 'ghost' : legacy.includes('primary') ? 'default' : 'destructive')
  const triggerSize = size ?? (legacy.includes('sm') ? 'sm' : 'default')

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          ref={ref}
          type="button"
          variant={triggerVariant}
          size={triggerSize}
          className={cn(...extra, legacy.includes('block') && 'w-full')}
        >
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>انصراف</AlertDialogCancel>
          <AlertDialogAction className={legacyClass} onClick={() => ref.current?.form?.requestSubmit()}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
