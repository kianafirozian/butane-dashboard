'use client'

import { useMemo, useRef, useState } from 'react'
import { createFactor } from '@/app/(app)/factor/actions'
import AmountInput from '@/components/AmountInput'
import { Plus } from 'lucide-react'
import ClientFields, { readClient, type ClientOptions } from '@/components/ClientFields'
import Amount from '@/components/Amount'
import { invoiceLabels } from '@/lib/labels'
import { lineTotalRial, numberToWords, rialToToman, tomanToRial, toNumber, todayJalaliStr, faNum } from '@butane/shared/format'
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

const num = toNumber
const lineTotal = (item: ItemRow) => lineTotalRial(num(item.qty), tomanToRial(num(item.price)))

export default function FactorForm({
  type,
  clients,
  date,
  categories,
  products,
  defaultClientId,
  isOwner,
}: {
  type: 'TANK' | 'PACKAGE'
  clients: ClientOptions
  categories: { id: number; name: string }[]
  products: PickerProduct[]
  date: string
  defaultClientId?: number
  isOwner?: boolean
}) {
  const [allowNegative, setAllowNegative] = useState(false)
  const nextKey = useRef(1)
  const [items, setItems] = useState<ItemRow[]>([])
  const [choosing, setChoosing] = useState(false)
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
    () => items.reduce((a, i) => a + lineTotal(i), BigInt(0)),
    [items]
  )

  const filteredProducts = products.filter(
    (p) =>
      (mCat === 'all' || p.categoryId === mCat) &&
      (!mSearch.trim() || p.name.includes(mSearch.trim()))
  )

  const openPicker = (idx: number) => {
    setChoosing(type === 'PACKAGE' && idx === items.length)
    setMCat(type === 'TANK' ? categories.find((c) => c.name === 'مخازن')?.id ?? 'all' : 'all')
    setMSearch('')
    setPickIndex(idx)
    setModalOpen(true)
  }

  const addRow = (product?: PickerProduct) => {
    const row = {
      key: nextKey.current++, productId: product?.id ?? null, name: product?.name ?? '',
      catName: product?.categoryName ?? '', price: product ? String(product.salePrice) : '', qty: '1',
    }
    setItems((prev) => pickIndex === prev.length ? [...prev, row]
      : prev.map((it, i) => i === pickIndex ? { ...row, qty: it.qty } : it))
    setModalOpen(false)
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const client = readClient(form)
    setError('')
    if (items.some((i) => !i.name.trim() || !num(i.qty) || !i.price)) {
      setError('نام، تعداد و قیمت هر ردیف را وارد کنید')
      return
    }
    const payloadItems = items.map((i) => ({
      productId: i.productId, name: i.name.trim(), qty: num(i.qty), unitPrice: num(i.price),
    }))
    const payloadCheques = cheques
      .filter((c) => num(c.amount) > 0)
      .map((c) => ({ amount: num(c.amount), due: c.due, note: c.note || null }))
    if (!client.clientName.trim()) { setError('نام مشتری را وارد کنید'); return }
    if (payloadItems.length === 0) { setError('حداقل یک قلم به فاکتور اضافه کنید'); return }
    setSaving(true)
    try {
      const res = await createFactor({
        type,
        ...client,
        date: String(form.get('date') ?? ''),
        items: payloadItems,
        cashAmount: num(cashAmount),
        cheques: payloadCheques,
        note: note || null,
        allowNegative,
      })
      if ('id' in res) return window.location.assign(`/factor/${res.id}`)
      setError(res.error)
    } catch {
      setError('ثبت فاکتور تأیید نشد. فروش‌های اخیر را بررسی کنید.')
    }
    setSaving(false)
  }

  return (
    <form onSubmit={submit}>
      <fieldset className="form-body" disabled={saving}>
        <div className="card fitems">
          <div className="rowsplit">
            <h3>فاکتور فروش {invoiceLabels[type]}</h3>
            <a className="small link" href="/inventory">کالاها</a>
          </div>
          <ClientFields clients={clients} defaultClientId={defaultClientId} date={date} />

          {items.length > 0 && (
            <div className="fitem fcolumns small" aria-hidden="true">
              <span>ردیف</span><span>شرح کالا</span><span>تعداد</span>
              <span>قیمت واحد (تومان)</span><span>مبلغ کل (تومان)</span>
            </div>
          )}
          {items.map((it, i) => (
            <div className="fitem" key={it.key}>
              <span className="findex"><span className="fmobile small">ردیف </span>{faNum(i + 1)}</span>
              {it.productId === null ? (
                <input className="input" aria-label="شرح کالا" placeholder="شرح کالا" value={it.name}
                  onChange={(e) => setItems((rows) => rows.map((row, index) => index === i ? { ...row, name: e.target.value } : row))} />
              ) : (
                <Button type="button" variant="secondary" onClick={() => openPicker(i)}
                  className="h-auto min-h-12 w-full justify-start whitespace-normal py-2 text-right">
                  {it.name} <span className="badge mut">{it.catName}</span>
                </Button>
              )}
              <div className="fqty">
                <span className="fmobile small">تعداد</span>
                <input className="input ltr qty" title="تعداد" inputMode="decimal" value={it.qty}
                  onChange={(e) => setItems((rows) => rows.map((row, index) => index === i ? { ...row, qty: e.target.value } : row))} />
              </div>
              <div className="fprice">
                <span className="fmobile small">قیمت واحد (تومان)</span>
                <AmountInput
                  className="input ltr" title="قیمت واحد (تومان)" placeholder="تومان" compact
                  value={it.price}
                  onValueChange={(v) => setItems((rows) => rows.map((row, index) => index === i ? { ...row, price: v } : row))}
                />
              </div>
              <div className="fline">
                <span className="fmobile small">مبلغ کل (تومان)</span>
                <Amount rial={lineTotal(it)} />
              </div>
              <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive"
                onClick={() => setItems((rows) => rows.filter((_, index) => index !== i))}
              >حذف</Button>
            </div>
          ))}
          <Button type="button" variant="secondary" size="icon" aria-label="افزودن ردیف"
            onClick={() => openPicker(items.length)}>
            <Plus />
          </Button>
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
            onClick={() => setCheques((p) => [...p, { key: nextKey.current++, amount: '', due: todayJalaliStr(), note: '' }])}
          >افزودن چک</Button>
        </div>

        <div className="total-line" style={{ borderTop: 0 }}>
          <span>جمع فاکتور</span>
          <Amount rial={total} withUnit />
        </div>
        <div className="words mb-3" aria-live="polite">{numberToWords(rialToToman(total))} تومان</div>

        {error ? <div className="err">{error}</div> : null}
        <Button type="submit" variant="default" className="w-full" loading={saving}>
          ثبت و نمایش فاکتور
        </Button>

        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="max-h-[80vh] gap-0 overflow-y-auto sm:max-w-[460px]">
            <DialogHeader className="mb-3">
              <DialogTitle>انتخاب کالا</DialogTitle>
            </DialogHeader>
            {choosing ? (
              <div className="cols">
                <Button type="button" variant="secondary" onClick={() => addRow()}>ورود دستی</Button>
                <Button type="button" onClick={() => setChoosing(false)}>انتخاب از دسته‌ها</Button>
              </div>
            ) : <>
              <input className="input mb-3" placeholder="نام کالا" value={mSearch} onChange={(e) => setMSearch(e.target.value)} />
              <div className="mchips">
                <span className={'chip' + (mCat === 'all' ? ' on' : '')} onClick={() => setMCat('all')}>همه</span>
                {categories.map((c) => (
                  <span key={c.id} className={'chip' + (mCat === c.id ? ' on' : '')} onClick={() => setMCat(c.id)}>{c.name}</span>
                ))}
              </div>
              <div>
                {filteredProducts.map((p) => (
                  <div className="mrow" key={p.id} onClick={() => addRow(p)}>
                    <div>
                      <div className="mname">{p.name} <span className="badge mut">{p.categoryName}</span></div>
                      <div className="small">{p.tankModelName ? `${p.tankModelName} · ` : ''}{p.isService ? 'خدمات' : `موجودی ${faNum(p.stock)}`}</div>
                    </div>
                    <div className="mprice amount">{faNum(p.salePrice)}</div>
                  </div>
                ))}
                {filteredProducts.length === 0 && <div className="small">کالایی پیدا نشد.</div>}
              </div>
            </>}
          </DialogContent>
        </Dialog>
      </fieldset>
    </form>
  )
}
