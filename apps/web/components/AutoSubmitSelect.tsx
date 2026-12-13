'use client'

import type { SelectHTMLAttributes } from 'react'

// A filter <select> that applies itself on change, so there is no extra «فیلتر» tap.
export default function AutoSubmitSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />
}
