'use client'

import { Fragment, useMemo, useRef, useState } from 'react'
import { createFactor } from '@/app/(app)/factor/actions'
import AmountInput from '@/components/AmountInput'
import { Plus } from 'lucide-react'
import ClientFields, { readClient, type ClientOptions } from '@/components/ClientFields'
import Amount from '@/components/Amount'
import { invoiceLabels } from '@/lib/labels'
import { tankExtras } from '@/lib/tank-receipt'
import { lineTotalRial, normalizeFa, numberToWords, parseAmount, rialToToman, tomanToRial, toNumber, faNum } from '@butane/shared/format'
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
type ExtraRow = { qty: string; price: string }
type TankCondition = '' | 'نو' | 'دست دوم'

const num = toNumber
const lineTotal = (item: ItemRow) => lineTotalRial(num(item.qty), tomanToRial(num(item.price)))

const allowsFraction = (unit: string) => ['متر', 'کیلوگرم'].includes(normalizeFa(unit).replace(/\s+/g, ''))

const parseExtraQty = (unit: string, raw: string) => {
  const qty = parseAmount(raw, 1e6)
  if (qty === null || qty <= 0) return null
  if (!allowsFraction(unit) && !Number.isInteger(qty)) return null
  return qty
}

const parseExtraPrice = (raw: string) => {
  const price = parseAmount(raw, 1e13)
  if (price === null || price <= 0 || !Number.isInteger(price)) return null
  return price
}

const extraTotal = (row: ExtraRow, unit: string) => {
  const qty = parseExtraQty(unit, row.qty)
  const price = parseExtraPrice(row.price)
  return qty === null || price === null ? BigInt(0) : lineTotalRial(qty, tomanToRial(price))
}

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
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [extras, setExtras] = useState<ExtraRow[]>(() => tankExtras.map(() => ({ qty: '', price: '' })))
  const [capacity, setCapacity] = useState('')
  const [condition, setCondition] = useState<TankCondition>('')

  // پنجره انتخاب کالا
  const [modalOpen, setModalOpen] = useState(false)
  const [pickIndex, setPickIndex] = useState(0)
  const [mCat, setMCat] = useState<number | 'all'>('all')
  const [mSearch, setMSearch] = useState('')

  const itemsTotal = useMemo(
    () => items.reduce((a, i) => a + lineTotal(i), BigInt(0)),
    [items]
  )
  const extrasTotal = useMemo(
    () => type === 'TANK'
      ? tankExtras.reduce((a, extra, index) => a + extraTotal(extras[index] ?? { qty: '', price: '' }, extra.unit), BigInt(0))
      : BigInt(0),
    [type, extras]
  )
  const total = itemsTotal + extrasTotal
  const filledExtras = extras.filter((row) => row.qty.trim() || row.price.trim()).length

  const setExtra = (index: number, patch: Partial<ExtraRow>) => {
    setExtras((rows) => rows.map((row, i) => i === index ? { ...row, ...patch } : row))
  }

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
    if (type === 'TANK' && pickIndex === 0 && (items[0]?.productId ?? null) !== (product?.id ?? null)) {
      setCapacity('')
      setCondition('')
    }
    const row = {
      key: nextKey.current++, productId: product?.id ?? null, name: product?.name ?? '',
      catName: product?.categoryName ?? '', price: product?.salePrice ? String(product.salePrice) : '', qty: '1',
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
    const extraItems: { productId: null; name: string; qty: number; unitPrice: number }[] = []
    if (type === 'TANK') {
      for (let index = 0; index < tankExtras.length; index++) {
        const extra = tankExtras[index]
        if (!extra) continue
        const row = extras[index] ?? { qty: '', price: '' }
        const qtyRaw = row.qty.trim()
        const priceRaw = row.price.trim()
        if (!qtyRaw && !priceRaw) continue
        if (!qtyRaw || !priceRaw) {
          setError(`تعداد و قیمت «${extra.name}» را کامل کنید`)
          return
        }
        const qty = parseExtraQty(extra.unit, qtyRaw)
        if (qty === null) {
          const anyQty = parseAmount(qtyRaw, 1e6)
          setError(anyQty !== null && anyQty > 0 && !Number.isInteger(anyQty)
            ? `تعداد «${extra.name}» باید عدد صحیح باشد`
            : `تعداد «${extra.name}» معتبر نیست`)
          return
        }
        const price = parseExtraPrice(priceRaw)
        if (price === null) {
          setError(`قیمت «${extra.name}» معتبر نیست`)
          return
        }
        extraItems.push({ productId: null, name: extra.name, qty, unitPrice: price })
      }
    }
    const detailParts = [
      capacity.trim() ? `ظرفیت ${capacity.trim()}` : '',
      condition,
    ].filter(Boolean)
    const tankDetails = detailParts.join('، ')
    const payloadItems = items.map((i, index) => {
      const name = type === 'TANK' && index === 0 && tankDetails ? `${i.name.trim()}، ${tankDetails}` : i.name.trim()
      return { productId: i.productId, name, qty: num(i.qty), unitPrice: num(i.price) }
    })
    if (type === 'TANK') payloadItems.push(...extraItems)
    if (!client.clientName.trim()) { setError('نام مشتری را وارد کنید'); return }
    if (payloadItems.length === 0) { setError('حداقل یک قلم به فاکتور اضافه کنید'); return }
    setSaving(true)
    try {
      const res = await createFactor({
        type,
        ...client,
        date: String(form.get('date') ?? ''),
        items: payloadItems,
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
            <Fragment key={it.key}>
              <div className="fitem">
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
                  onClick={() => {
                    if (type === 'TANK' && i === 0) {
                      setCapacity('')
                      setCondition('')
                    }
                    setItems((rows) => rows.filter((_, index) => index !== i))
                  }}
                >حذف</Button>
              </div>
              {type === 'TANK' && i === 0 && (
                <div className="mb-2 flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label htmlFor="tank-capacity" className="mb-1 block text-[13px] text-muted-foreground">ظرفیت مخزن</label>
                    <input id="tank-capacity" className="input min-h-10 py-1" placeholder="مثلاً ۵۰۰ گالنی"
                      value={capacity} onChange={(e) => setCapacity(e.target.value)} />
                  </div>
                  <div className="w-32">
                    <label htmlFor="tank-condition" className="mb-1 block text-[13px] text-muted-foreground">وضعیت مخزن</label>
                    <select id="tank-condition" className="min-h-10 py-1" value={condition}
                      onChange={(e) => setCondition(e.target.value as TankCondition)}>
                      <option value="">نامشخص</option>
                      <option value="نو">نو</option>
                      <option value="دست دوم">دست دوم</option>
                    </select>
                  </div>
                </div>
              )}
            </Fragment>
          ))}
          <Button type="button" variant="secondary" size="icon" aria-label="افزودن ردیف"
            onClick={() => openPicker(items.length)}>
            <Plus />
          </Button>
          {type === 'TANK' && (
            <details className="acc mt-3">
              <summary>اقلام و خدمات مخزن{filledExtras > 0 ? ` (${faNum(filledExtras)})` : ''}</summary>
              <div className="table-wrap">
                <table className="min-w-[520px] text-[13px] [&_th]:px-1.5 [&_th]:py-1 [&_td]:px-1.5 [&_td]:py-1 [&_td]:align-middle">
                  <thead>
                    <tr>
                      <th>ردیف</th>
                      <th>شرح کالا</th>
                      <th>واحد</th>
                      <th>تعداد</th>
                      <th>قیمت واحد (تومان)</th>
                      <th className="num">مبلغ کل (تومان)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tankExtras.map((extra, index) => {
                      const row = extras[index] ?? { qty: '', price: '' }
                      const priceId = `tank-extra-price-${index}`
                      return (
                        <tr key={extra.name}>
                          <td>{faNum(index + 2)}</td>
                          <td>{extra.name}</td>
                          <td className="whitespace-nowrap">{extra.unit}</td>
                          <td>
                            <input
                              className="input ltr min-h-10 py-1 text-center"
                              aria-label={`تعداد ${extra.name}`}
                              title={`تعداد (${extra.unit})`}
                              inputMode={allowsFraction(extra.unit) ? 'decimal' : 'numeric'}
                              value={row.qty}
                              onChange={(e) => setExtra(index, { qty: e.target.value })}
                            />
                          </td>
                          <td>
                            <label htmlFor={priceId} className="sr-only">قیمت واحد {extra.name} (تومان)</label>
                            <AmountInput
                              id={priceId}
                              className="input ltr min-h-10 py-1"
                              compact
                              placeholder="تومان"
                              value={row.price}
                              onValueChange={(value) => setExtra(index, { price: value })}
                            />
                          </td>
                          <td className="num">
                            <Amount rial={extraTotal(row, extra.unit)} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={5} className="font-semibold">جمع ردیف‌های جانبی</td>
                      <td className="num font-semibold"><Amount rial={extrasTotal} /></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </details>
          )}
          {isOwner && (
            <div className="field check">
              <input type="checkbox" id="allowNegative" checked={allowNegative} onChange={(e) => setAllowNegative(e.target.checked)} />
              <label htmlFor="allowNegative">اجازه موجودی منفی</label>
            </div>
          )}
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
                    <div className="mprice amount">{p.salePrice ? faNum(p.salePrice) : null}</div>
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
