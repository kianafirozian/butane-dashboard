'use client'

import { useState } from 'react'
import { createGasSale } from '@/app/(app)/sales/actions'
import { lineTotalRial, numberToWords, rialToToman, tomanToRial, toNumber } from '@butane/shared/format'
import ClientFields, { readClient, type ClientOptions } from '@/components/ClientFields'
import Amount from '@/components/Amount'
import { Button } from '@/components/ui/button'
import AmountInput from '@/components/AmountInput'

const num = toNumber

export default function GasForm({
  clients,
  providers = [],
  date,
  defaultClientId,
  defaultRate = '',
  showInvoice = false,
}: {
  clients: ClientOptions
  providers?: { id: number; name: string }[]
  date?: string
  defaultClientId?: number
  // The rate of the last gas sale, so it is not retyped every time.
  defaultRate?: string
  showInvoice?: boolean
}) {
  const [kg, setKg] = useState('')
  const [rate, setRate] = useState(defaultRate)
  const [providerId, setProviderId] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const total = lineTotalRial(num(kg), tomanToRial(num(rate)))

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const client = readClient(form)
    setError('')
    if (!client.clientName.trim()) { setError('نام مشتری را وارد کنید'); return }
    if (num(kg) <= 0) { setError('کیلوگرم معتبر نیست'); return }
    if (!rate && showInvoice) { setError('نرخ معتبر نیست'); return }
    setSaving(true)
    try {
      const res = await createGasSale({
        ...client,
        date: date === undefined ? undefined : String(form.get('date') ?? ''),
        showInvoice,
        kg: num(kg),
        rate: num(rate),
        gasProviderId: Number(providerId) || null,
        status: 'REQUESTED',
        note: showInvoice ? null : note || null,
      })
      if ('id' in res) return window.location.assign(`/factor/${res.id}`)
      setError(res.error)
    } catch (e) {
      if (!String(e).includes('NEXT_REDIRECT')) setError('خطا در ثبت فروش گاز')
    }
    setSaving(false)
  }

  return (
    <div className="card">
      <form onSubmit={submit}>
        <fieldset className="form-body" disabled={saving}>
          <h3>فروش گاز</h3>

          <ClientFields clients={clients} defaultClientId={defaultClientId} date={date} showPhone />

          <div className="cols">
            <div className="field">
              <label>کیلوگرم</label>
              <input
                className="input ltr"
                value={kg} onChange={(e) => setKg(e.target.value)}
              />
            </div>
            <div className="field">
              <label>نرخ هر کیلو، تومان</label>
              <AmountInput value={rate} onValueChange={setRate} />
            </div>
            <div className="field">
              <label htmlFor="gas-provider">ارائه‌دهنده گاز</label>
              <select id="gas-provider" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
                <option value="">بدون ارائه‌دهنده</option>
                {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>

          {!showInvoice && (
            <div className="field">
              <label>توضیحات</label>
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          )}

          <div className="total-line">
            <span>جمع</span>
            <Amount rial={total} withUnit />
          </div>
          <div className="words">{numberToWords(rialToToman(total))} تومان</div>

          {error ? <div className="err">{error}</div> : null}
          <Button
            className="w-full" loading={saving}
            type="submit" disabled={saving}
          >
            {saving ? 'در حال ثبت…' : showInvoice ? 'ثبت و نمایش فاکتور' : 'ثبت'}
          </Button>
        </fieldset>
      </form>
    </div>
  )
}
