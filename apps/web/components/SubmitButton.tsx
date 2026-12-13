'use client'

import { useFormStatus } from 'react-dom'
import { Button, type ButtonProps } from '@/components/ui/button'

// Disabled while its form is submitting, so a double tap cannot record a payment twice.
export default function SubmitButton(props: Omit<ButtonProps, 'type' | 'loading'>) {
  const { pending } = useFormStatus()
  return <Button {...props} type="submit" loading={pending} />
}
