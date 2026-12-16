'use client'

import { useMemo, useState } from 'react'
import { createFactor } from '@/app/(app)/factor/actions'
import AmountInput from '@/components/AmountInput'
import { enDigits, todayJalaliStr, faNum } from '@butane/shared/format'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type PickerProduct = {
  id: number
  name: string
  categoryId: number
  categoryName: string
  tankModelName: string | null
  salePrice: number
  stock: number
  isService: boolean
}

type ItemRow = { key: number; productId: number | null; name: string; catName: string; qty: string; price: string }
type ChequeRow = { key: number; amount: string; due: string; note: string }

const num = (s: string) => Number(enDigits(String(s)).replace(/[^\d.]/g, '')) || 0
let keySeq = 1

export default function FactorForm({
  clients,
  categories,
  products,
  defaultClientId,
  isOwner,
}: {
  clients: { id: number; name: string; phone: string; region: string | null }[]
  categories: { id: number; name: string }[]
  products: PickerProduct[]
  defaultClientId?: number
  isOwner?: boolean
}) {
  const [clientId, setClientId] = useState<number>(defaultClientId || clients[0]?.id || 0)
  const [allowNegative, setAllowNegative] = useState(false)
  const [items, setItems] = useState<ItemRow[]>([
    { key: keySeq++, productId: null, name: '', catName: '', qty: '1', price: '' },
  ])
  const [cheques, setCheques] = useState<ChequeRow[]>([])
  const [cashAmount, setCashAmount] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // پنجره انتخاب کالا
  const [modalOpen, setModalOpen] = useState(false)
  const [pickIndex, setPickIndex] = useState(0)
  const [mCat, setMCat] = useState<number | 'all'>('all')
  const [mSearch, setMSearch] = useState('')

  const total = useMemo(
    () => items.reduce((a, i) => a + Math.round(num(i.qty) * num(i.price)), 0),
    [items]
  )

  const filteredProducts = products.filter(
    (p) =>
      (mCat === 'all' || p.categoryId === mCat) &&
      (!mSearch.trim() || p.name.includes(mSearch.trim()))
  )

  const openPicker = (idx: number) => {
    setPickIndex(idx)
    setModalOpen(true)
  }

  const pickProduct = (p: PickerProduct) => {
    setItems((prev) =>
      prev.map((it, i) =>
        i === pickIndex
          ? { ...it, productId: p.id, name: p.name, catName: p.categoryName, price: String(p.salePrice) }
          : it
      )
    )
    setModalOpen(false)
    setMSearch('')
  }

  const submit = async () => {
    setError('')
    const payloadItems = items
      .filter((i) => i.name.trim() && num(i.qty) > 0)
      .map((i) => ({ productId: i.productId, name: i.name.trim(), qty: num(i.qty), unitPrice: num(i.price) }))
    const payloadCheques = cheques
      .filter((c) => num(c.amount) > 0)
      .map((c) => ({ amount: num(c.amount), due: c.due, note: c.note || null }))
    if (!clientId) { setError('مشتری را انتخاب کنید'); return }
    if (payloadItems.length === 0) { setError('حداقل یک قلم به فاکتور اضافه کنید'); return }
    setSaving(true)
    try {
      const res = await createFactor({
        clientId,
        items: payloadItems,
        cashAmount: num(cashAmount),
        cheques: payloadCheques,
        note: note || null,
        allowNegative,
      })
      if (res && res.error) setError(res.error)
    } catch (e) {
      if (!String(e).includes('NEXT_REDIRECT')) setError('خطا در ذخیره فاکتور')
    }
    setSaving(false)
  }

  return (
    <fieldset className="form-body" disabled={saving}>
    <div className="fwrap">
      <div className="card fitems">
        <div className="rowsplit">
          <h3>فاکتور فروش</h3>
          <a className="small link" href="/inventory">کالاها</a>
        </div>
        <div className="field">
          <label>مشتری</label>
          <select value={clientId} onChange={(e) => setClientId(Number(e.target.value))}>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.region || c.phone})
              </option>
            ))}
          </select>
        </div>

        {items.map((it, i) => (
          <div className="fitem" key={it.key}>
            <Button
              type="button" variant="secondary" onClick={() => openPicker(i)}
              className="h-auto min-h-12 w-full justify-start whitespace-normal py-2 text-right"
            >
              {it.name ? (
                <>{it.name} <span className="badge mut">{it.catName}</span></>
              ) : (
                <span className="small">انتخاب کالا</span>
              )}
            </Button>
            <input
              className="input qty" title="تعداد"
              value={it.qty}
              onChange={(e) => setItems((p) => p.map((x, xi) => (xi === i ? { ...x, qty: e.target.value } : x)))}
            />
            <div>
              <AmountInput
                className="input ltr" title="قیمت واحد (تومان)" placeholder="تومان" compact
                value={it.price}
                onValueChange={(v) => setItems((p) => p.map((x, xi) => (xi === i ? { ...x, price: v } : x)))}
              />
            </div>
            <div className="amount">{faNum(Math.round(num(it.qty) * num(it.price)))}</div>
            <Button
              type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive"
              onClick={() => setItems((p) => (p.length > 1 ? p.filter((_, xi) => xi !== i) : p))}
            >حذف</Button>
          </div>
        ))}
        <Button
          type="button" variant="secondary" size="md" className="mt-1"
          onClick={() => setItems((p) => [...p, { key: keySeq++, productId: null, name: '', catName: '', qty: '1', price: '' }])}
        >قلم دیگر</Button>
        {isOwner && (
          <div className="field check">
            <input type="checkbox" id="allowNegative" checked={allowNegative} onChange={(e) => setAllowNegative(e.target.checked)} />
            <label htmlFor="allowNegative">اجازه موجودی منفی</label>
          </div>
        )}

        <div className="field" style={{ marginTop: 16 }}><label>توضیحات فاکتور</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <h3>پرداخت</h3>
        <div className="field"><label>نقد، تومان</label>
          <AmountInput value={cashAmount} onValueChange={setCashAmount} />
        </div>
        {cheques.length > 0 && <div className="field"><label>چک‌ها</label></div>}
        {cheques.map((c, i) => (
          <div className="cheq-row" key={c.key}>
            <div>
              <AmountInput
                className="input ltr" placeholder="مبلغ، تومان" compact
                value={c.amount}
                onValueChange={(v) => setCheques((p) => p.map((x, xi) => (xi === i ? { ...x, amount: v } : x)))}
              />
            </div>
            <input className="input ltr" placeholder="سررسید" value={c.due}
              onChange={(e) => setCheques((p) => p.map((x, xi) => (xi === i ? { ...x, due: e.target.value } : x)))} />
            <input className="input" placeholder="بانک و شماره" value={c.note}
              onChange={(e) => setCheques((p) => p.map((x, xi) => (xi === i ? { ...x, note: e.target.value } : x)))} />
            <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setCheques((p) => p.filter((_, xi) => xi !== i))}>حذف</Button>
          </div>
        ))}
        <Button
          type="button" variant="secondary" size="md"
          onClick={() => setCheques((p) => [...p, { key: keySeq++, amount: '', due: todayJalaliStr(), note: '' }])}
        >افزودن چک</Button>
      </div>

      <div className="total-line" style={{ borderTop: 0 }}>
        <span>جمع فاکتور</span>
        <span><span className="amount">{faNum(total)}</span> <span className="small">تومان</span></span>
      </div>

      {error ? <div className="err">{error}</div> : null}
      <Button type="button" variant="default" className="w-full" loading={saving} onClick={submit}>
        ثبت و نمایش فاکتور
      </Button>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[80vh] gap-0 overflow-y-auto sm:max-w-[460px]">
          <DialogHeader className="mb-3">
            <DialogTitle>انتخاب کالا</DialogTitle>
          </DialogHeader>
          <input className="input mb-3" placeholder="نام کالا" value={mSearch} onChange={(e) => setMSearch(e.target.value)} />
          <div className="mchips">
            <span className={'chip' + (mCat === 'all' ? ' on' : '')} onClick={() => setMCat('all')}>همه</span>
            {categories.map((c) => (
              <span key={c.id} className={'chip' + (mCat === c.id ? ' on' : '')} onClick={() => setMCat(c.id)}>{c.name}</span>
            ))}
          </div>
          <div>
            {filteredProducts.map((p) => (
              <div className="mrow" key={p.id} onClick={() => pickProduct(p)}>
                <div>
                  <div className="mname">{p.name} <span className="badge mut">{p.categoryName}</span></div>
                  <div className="small">{p.tankModelName ? `${p.tankModelName} · ` : ''}{p.isService ? 'خدمات' : `موجودی ${faNum(p.stock)}`}</div>
                </div>
                <div className="mprice amount">{faNum(p.salePrice)}</div>
              </div>
            ))}
            {filteredProducts.length === 0 && <div className="small">کالایی پیدا نشد.</div>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </fieldset>
  )
}
