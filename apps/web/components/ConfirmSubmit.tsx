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

const tones = {
  danger: 'bg-destructive border-destructive text-white hover:border-destructive hover:bg-destructive/90',
  primary: '',
}

// One confirmation dialog for every destructive or irreversible action.
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel = 'تأیید',
  onConfirm,
  tone = 'danger',
}: {
  trigger: ReactNode
  title: string
  description: string
  confirmLabel?: string
  onConfirm: () => void
  tone?: keyof typeof tones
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
          <AlertDialogAction className={tones[tone]} onClick={onConfirm}>{confirmLabel}</AlertDialogAction>
          <AlertDialogCancel>انصراف</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// Submits the surrounding <form> only after the user confirms.
export default function ConfirmSubmit({
  label = '',
  icon,
  ariaLabel,
  title,
  description,
  confirmLabel,
  variant = 'destructive',
  size = 'default',
  className,
}: {
  label?: string
  icon?: ReactNode
  ariaLabel?: string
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
      trigger={<Button ref={ref} type="button" variant={variant} size={size} className={className} loading={pending} aria-label={ariaLabel} title={ariaLabel}>{icon ?? label}</Button>}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      onConfirm={() => ref.current?.form?.requestSubmit()}
      tone={variant === 'destructive' || variant === 'ghost' ? 'danger' : 'primary'}
    />
  )
}
