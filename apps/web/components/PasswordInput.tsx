'use client'

import { useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

export default function PasswordInput({ className, ...props }: Props) {
  const [shown, setShown] = useState(false)
  return (
    <div className="pw">
      <input {...props} type={shown ? 'text' : 'password'} className={'input ltr' + (className ? ' ' + className : '')} />
      <button
        type="button"
        className="pw-toggle"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'پنهان کردن رمز' : 'نمایش رمز'}
        aria-pressed={shown}
      >
        {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  )
}
