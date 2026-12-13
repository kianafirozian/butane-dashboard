'use client'

import { useState } from 'react'
import { createGasSale } from '@/app/(app)/sales/actions'
import { enDigits, faNum } from '@butane/shared/format'
import { Button } from '@/components/ui/button'
import { gasStatusOptions } from '@/lib/labels'

const num = (s: string) => Number(enDigits(String(s)).replace(/[^\d.]/g, '')) || 0

export default function GasForm({
  clients,
  defaultClientId,
  defaultRate = '',
}: {
  clients: { id: number; name: string; phone: string }[]
  defaultClientId?: number
  // The rate of the last gas sale, so it is not retyped every time.
  defaultRate?: string
}) {
  const preset = clients.some((c) => c.id === defaultClientId) ? defaultClientId : undefined
  const [clientId, setClientId] = useState<number>(preset || clients[0]?.id || 0)
  const [kg, setKg] = useState('')
  const [rate, setRate] = useState(defaultRate)
  const [status, setStatus] = useState('REQUESTED')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const total = Math.round(num(kg) * num(rate))

  const submit = async () => {
    setError('')
    if (!clientId) { setError('مشتری را انتخاب کنید'); return }
    if (num(kg) <= 0) { setError('کیلوگرم معتبر نیست'); return }
    if (num(rate) < 0) { setError('نرخ معتبر نیست'); return }
    setSaving(true)
    try {
      const res = await createGasSale({
        clientId,
        kg: num(kg),
        rate: num(rate),
        status,
        note: note || null,
      })
      if (res && res.error) setError(res.error)
    } catch (e) {
      if (!String(e).includes('NEXT_REDIRECT')) setError('خطا در ثبت فروش گاز')
    }
    setSaving(false)
  }

  return (
    <div className="card">
      <fieldset className="form-body" disabled={saving}>
      <h3>فروش گاز</h3>

      <div className="field">
        <label>مشتری</label>
        <select value={clientId} onChange={(e) => setClientId(Number(e.target.value))}>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.phone})
            </option>
          ))}
        </select>
      </div>

      <div className="cols">
        <div className="field">
          <label>کیلوگرم</label>
          <input
            className="input ltr" 
            value={kg} onChange={(e) => setKg(e.target.value)}
          />
        </div>
        <div className="field">
          <label>نرخ هر کیلو، ریال</label>
          <input
            className="input ltr" 
            value={rate} onChange={(e) => setRate(e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label>وضعیت</label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {gasStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className="field">
        <label>توضیحات</label>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      <div className="total-line">
        <span>جمع</span>
        <span><span className="amount">{faNum(total)}</span> <span className="small">ریال</span></span>
      </div>

      {error ? <div className="err">{error}</div> : null}
      <Button
        className="w-full" loading={saving}
        disabled={saving || clients.length === 0} onClick={submit}
      >
        {saving ? 'در حال ثبت…' : 'ثبت'}
      </Button>
      </fieldset>
    </div>
  )
}
