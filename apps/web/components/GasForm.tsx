'use client'

import { useState } from 'react'
import { createGasSale } from '@/app/(app)/sales/actions'
import { enDigits, faNum } from '@butane/shared/format'

const num = (s: string) => Number(enDigits(String(s)).replace(/[^\d.]/g, '')) || 0

export default function GasForm({
  clients,
  defaultClientId,
}: {
  clients: { id: number; name: string; phone: string }[]
  defaultClientId?: number
}) {
  const [clientId, setClientId] = useState<number>(defaultClientId || clients[0]?.id || 0)
  const [kg, setKg] = useState('')
  const [rate, setRate] = useState('')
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
      <h3>فروش گاز مایع</h3>
      <div className="hint">چرخه: درخواست گاز ← تخلیه گاز ← تسویه گاز</div>

      <div className="field">
        <label>مشتری</label>
        <select value={clientId} onChange={(e) => setClientId(Number(e.target.value))}>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.phone}
            </option>
          ))}
        </select>
      </div>

      <div className="cols">
        <div className="field">
          <label>کیلوگرم</label>
          <input
            className="input" style={{ direction: 'ltr', textAlign: 'left' }} placeholder="مثلاً ۱۰۰"
            value={kg} onChange={(e) => setKg(e.target.value)}
          />
        </div>
        <div className="field">
          <label>نرخ هر کیلو (ریال)</label>
          <input
            className="input" style={{ direction: 'ltr', textAlign: 'left' }} placeholder="مثلاً 200000"
            value={rate} onChange={(e) => setRate(e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label>وضعیت</label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="REQUESTED">درخواست گاز</option>
          <option value="DELIVERED">تخلیه گاز</option>
          <option value="SETTLED">تسویه گاز</option>
        </select>
      </div>

      <div className="field">
        <label>توضیحات</label>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid var(--border)' }}>
        <b>جمع کل</b>
        <b className="amount" style={{ fontSize: 18 }}>{faNum(total)} <span className="small">ریال</span></b>
      </div>

      {error ? <div className="err">{error}</div> : null}
      <button
        className="btn primary" style={{ width: '100%', justifyContent: 'center' }}
        disabled={saving || clients.length === 0} onClick={submit}
      >
        {saving ? 'در حال ثبت…' : 'ثبت فروش گاز'}
      </button>
    </div>
  )
}
