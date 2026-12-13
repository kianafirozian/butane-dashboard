'use client'

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

// Locks every field while the server action runs, so Enter or a second tap cannot resubmit.
function Body({ children, onDone }: { children: ReactNode; onDone: () => void }) {
  const { pending } = useFormStatus()
  const was = useRef(false)
  useEffect(() => {
    if (was.current && !pending) onDone()
    was.current = pending
  }, [pending, onDone])
  return <fieldset className="form-body" disabled={pending}>{children}</fieldset>
}

// Server-action form that starts empty again after a save. On ?error= it keeps what was typed.
export default function ActionForm({ children, ...props }: Omit<ComponentProps<'form'>, 'action'> & { action: (fd: FormData) => void | Promise<void> }) {
  const [round, setRound] = useState(0)
  const done = useRef(() => {
    if (!new URLSearchParams(window.location.search).has('error')) setRound((r) => r + 1)
  })
  return (
    <form key={round} {...props}>
      <Body onDone={done.current}>{children}</Body>
    </form>
  )
}
