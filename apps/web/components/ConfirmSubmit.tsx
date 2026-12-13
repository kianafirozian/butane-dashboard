'use client'

import { useRef, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { Button, type ButtonProps } from '@/components/ui/button'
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

// One confirmation dialog for every destructive or irreversible action.
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel = 'بله',
  onConfirm,
}: {
  trigger: ReactNode
  title: string
  description: string
  confirmLabel?: string
  onConfirm: () => void
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>انصراف</AlertDialogCancel>
          <AlertDialogAction className={dangerFilled} onClick={onConfirm}>{confirmLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// Submits the surrounding <form> only after the user confirms.
export default function ConfirmSubmit({
  label,
  title,
  description,
  confirmLabel,
  variant = 'destructive',
  size = 'default',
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
  const { pending } = useFormStatus()
  return (
    <ConfirmDialog
      trigger={<Button ref={ref} type="button" variant={variant} size={size} className={className} loading={pending}>{label}</Button>}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      onConfirm={() => ref.current?.form?.requestSubmit()}
    />
  )
}
