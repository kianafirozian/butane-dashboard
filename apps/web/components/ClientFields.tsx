'use client'

import { useId, useState } from 'react'
import { enDigits, normalizeFa } from '@butane/shared/format'
import { Button } from '@/components/ui/button'
import type { activeClients } from '@/lib/client-entry'

export type ClientOptions = ReturnType<typeof activeClients>
type Client = ClientOptions[number]

const addressOf = (client?: Client) => [client?.address, client?.region].filter(Boolean).join('، ')

export function readClient(form: FormData) {
  return {
    clientId: Number(form.get('clientId')) || undefined,
    clientPhone: form.has('clientPhone') ? String(form.get('clientPhone')) : undefined,
    clientName: String(form.get('clientName') ?? ''),
    clientAddress: String(form.get('clientAddress') ?? ''),
  }
}

export default function ClientFields({ clients, defaultClientId, date, showPhone = date !== undefined }: {
  clients: ClientOptions
  defaultClientId?: number
  date?: string
  showPhone?: boolean
}) {
  const id = useId()
  const [selected, setSelected] = useState(() => clients.find((c) => c.id === defaultClientId))
  const [name, setName] = useState(selected?.name ?? '')
  const [phone, setPhone] = useState(selected?.phone ?? '')
  const [address, setAddress] = useState(addressOf(selected))
  const query = enDigits(normalizeFa(name))
  const matches = selected || !query ? [] : clients.filter((c) =>
    enDigits(normalizeFa(c.name)).includes(query) || c.phone.includes(query)
  ).slice(0, 5)

  function choose(client: Client) {
    setSelected(client)
    setName(client.name)
    setPhone(client.phone)
    setAddress(addressOf(client))
  }

  return (
    <>
      <div className={date ? 'invoice-client' : 'cols'}>
        <div className="field">
          <label htmlFor={id}>نام مشتری</label>
          <input type="hidden" name="clientId" value={selected?.id ?? ''} />
          <input id={id} className="input" name="clientName" autoComplete="off" required
            value={name} onChange={(e) => {
              if (selected) {
                setAddress('')
                setPhone('')
              }
              setSelected(undefined)
              setName(e.target.value)
            }} />
        </div>
        {date !== undefined && (
          <div className="field">
            <label htmlFor={id + '-date'}>تاریخ</label>
            <input id={id + '-date'} className="input ltr" name="date" defaultValue={date} required />
          </div>
        )}
        <div className="field">
          <label htmlFor={id + '-address'}>آدرس</label>
          <input id={id + '-address'} className="input" name="clientAddress" value={address}
            onChange={(e) => setAddress(e.target.value)} />
        </div>
        {showPhone && (
          <div className="field">
            <label htmlFor={id + '-phone'}>شماره تلفن</label>
            <input id={id + '-phone'} className="input ltr" type="tel" name="clientPhone" autoComplete="off"
              value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        )}
      </div>
      {matches.length > 0 && (
        <div className="mb-3">
          <div className="small">ثبت به‌عنوان مشتری جدید یا انتخاب حساب قبلی</div>
          <div className="row-actions">
            {matches.map((c) => (
              <Button type="button" variant="secondary" size="sm" key={c.id} onClick={() => choose(c)}
                className="h-auto min-h-9 whitespace-normal py-2">
                {[c.name, c.phone, addressOf(c)].filter(Boolean).join('، ')}
              </Button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
