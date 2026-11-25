'use client'

import { useMemo, useState } from 'react'
import { createFactor } from '@/app/(app)/factor/actions'
import { enDigits, todayJalaliStr, faNum } from '@butane/shared/format'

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
}: {
  clients: { id: number; name: string; phone: string; region: string | null }[]
  categories: { id: number; name: string }[]
  products: PickerProduct[]
  defaultClientId?: number
}) {
  const [clientId, setClientId] = useState<number>(defaultClientId || clients[0]?.id || 0)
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
      })
      if (res && res.error) setError(res.error)
    } catch (e) {
      if (!String(e).includes('NEXT_REDIRECT')) setError('خطا در ذخیره فاکتور')
    }
    setSaving(false)
  }

  return (
    <div className="fwrap" style={{ maxWidth: 700, margin: '0 auto' }}>
      <div className="card fitems">
        <div className="rowsplit" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>فاکتور فروش</h3>
          <span className="small">قیمت‌ها از کاتالوگ می‌آیند — در صورت نیاز، فقط در همین فاکتور تغییرشان بدهید</span>
        </div>
        <div className="field">
          <label>مشتری</label>
          <select value={clientId} onChange={(e) => setClientId(Number(e.target.value))}>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.region || c.phone}
              </option>
            ))}
          </select>
        </div>

        {items.map((it, i) => (
          <div className="fitem" key={it.key}>
            <button type="button" className="btn pickbtn" onClick={() => openPicker(i)}>
              {it.name ? (
                <>{it.name} <span className="badge mut">{it.catName}</span></>
              ) : (
                <span className="small">برای انتخاب کالا بزنید…</span>
              )}
            </button>
            <input
              className="input" style={{ textAlign: 'center' }} title="تعداد"
              value={it.qty}
              onChange={(e) => setItems((p) => p.map((x, xi) => (xi === i ? { ...x, qty: e.target.value } : x)))}
            />
            <input
              className="input" style={{ direction: 'ltr', textAlign: 'left' }} title="قیمت واحد (ریال)" placeholder="ریال"
              value={it.price}
              onChange={(e) => setItems((p) => p.map((x, xi) => (xi === i ? { ...x, price: e.target.value } : x)))}
            />
            <div className="amount">{faNum(Math.round(num(it.qty) * num(it.price)))}</div>
            <button
              type="button" className="btn sm"
              onClick={() => setItems((p) => (p.length > 1 ? p.filter((_, xi) => xi !== i) : p))}
            >حذف</button>
          </div>
        ))}
        <button
          type="button" className="btn ghost sm" style={{ width: '100%', justifyContent: 'center', marginTop: 6 }}
          onClick={() => setItems((p) => [...p, { key: keySeq++, productId: null, name: '', catName: '', qty: '1', price: '' }])}
        >+ افزودن قلم از کاتالوگ</button>

        <div className="field" style={{ marginTop: 16 }}><label>توضیحات فاکتور</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <h3>پرداخت</h3>
        <div className="field"><label>نقدی (ریال) — خالی بگذارید اگر همه چکی است</label>
          <input className="input" style={{ direction: 'ltr', textAlign: 'left' }} value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} placeholder="مثلاً 10000000" />
        </div>
        <div className="small" style={{ marginBottom: 8 }}>چک‌ها (مثلاً: ۱۰۰ عدد داده، ۲ چک گرفته):</div>
        {cheques.map((c, i) => (
          <div className="cheq-row" key={c.key}>
            <input className="input" placeholder="مبلغ چک (ریال)" style={{ direction: 'ltr', textAlign: 'left' }} value={c.amount}
              onChange={(e) => setCheques((p) => p.map((x, xi) => (xi === i ? { ...x, amount: e.target.value } : x)))} />
            <input className="input" placeholder="سررسید شمسی" style={{ direction: 'ltr', textAlign: 'left' }} value={c.due}
              onChange={(e) => setCheques((p) => p.map((x, xi) => (xi === i ? { ...x, due: e.target.value } : x)))} />
            <input className="input" placeholder="توضیحات (بانک، شماره)" value={c.note}
              onChange={(e) => setCheques((p) => p.map((x, xi) => (xi === i ? { ...x, note: e.target.value } : x)))} />
            <button type="button" className="btn sm" onClick={() => setCheques((p) => p.filter((_, xi) => xi !== i))}>حذف</button>
          </div>
        ))}
        <button
          type="button" className="btn ghost sm" style={{ width: '100%', justifyContent: 'center' }}
          onClick={() => setCheques((p) => [...p, { key: keySeq++, amount: '', due: todayJalaliStr(), note: '' }])}
        >+ افزودن چک</button>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <b>جمع کل فاکتور</b>
          <b className="amount" style={{ fontSize: 18 }}>{faNum(total)} <span className="small">ریال</span></b>
        </div>
      </div>

      {error ? <div className="err">{error}</div> : null}
      <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} disabled={saving} onClick={submit}>
        {saving ? 'در حال ذخیره…' : 'ثبت فاکتور و نمایش چاپ'}
      </button>

      {/* پنجره انتخاب کالا */}
      <div className={'modal' + (modalOpen ? ' open' : '')} onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false) }}>
        <div className="mbox">
          <div className="rowsplit" style={{ marginBottom: 0 }}>
            <h3 style={{ margin: 0 }}>انتخاب کالا</h3>
            <button type="button" className="btn sm ghost" onClick={() => setModalOpen(false)}>بستن</button>
          </div>
          <input className="input" style={{ margin: '12px 0' }} placeholder="جستجوی نام کالا…" value={mSearch} onChange={(e) => setMSearch(e.target.value)} />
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
            {filteredProducts.length === 0 && <div className="small">کالایی یافت نشد — از تب «مخازن و انبار» اضافه کنید</div>}
          </div>
          <div className="small" style={{ marginTop: 10, textAlign: 'center' }}>روی کالا بزنید تا انتخاب شود — قیمت‌ها از کاتالوگ و در فاکتور قابل تغییرند</div>
        </div>
      </div>
    </div>
  )
}
