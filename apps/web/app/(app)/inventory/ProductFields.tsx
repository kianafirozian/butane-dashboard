'use client'

import { useState } from 'react'
import AmountInput from '@/components/AmountInput'
import { Button } from '@/components/ui/button'
import { enDigits } from '@butane/shared/format'
import { isTankCategory } from '@/lib/inventory-filter'
import { formatTehranRegistration } from './registration'

type Category = { id: number; name: string }
type TankModel = { id: number; name: string }
type ProductDefaults = {
  name: string
  categoryId: number
  tankModelId: number | null
  salePrice: string
  purchasePrice: string
  stock: number
  lowStock: number
  isService: boolean
}

export default function ProductFields({
  categories,
  tankModels,
  product,
  defaultRegisteredDate,
  defaultRegisteredTime,
}: {
  categories: Category[]
  tankModels: TankModel[]
  product: ProductDefaults | null
  defaultRegisteredDate: string
  defaultRegisteredTime: string
}) {
  const [categoryId, setCategoryId] = useState(product ? String(product.categoryId) : '')
  const [tankModelId, setTankModelId] = useState(product?.tankModelId ? String(product.tankModelId) : '')
  const [registeredDate, setRegisteredDate] = useState(defaultRegisteredDate)
  const [registeredTime, setRegisteredTime] = useState(defaultRegisteredTime)
  const selectedCategory = categories.find((category) => String(category.id) === categoryId)
  const showTankModel = isTankCategory(selectedCategory?.name)
  const model2026 = tankModels.find((model) => enDigits(model.name).trim() === '2026')
  const defaultTankModelId = model2026 ? String(model2026.id) : 'new-2026'

  function changeCategory(value: string) {
    setCategoryId(value)
    const next = categories.find((category) => String(category.id) === value)
    if (!isTankCategory(next?.name)) setTankModelId('')
    else if (!product) setTankModelId(defaultTankModelId)
  }

  function setNow() {
    const now = formatTehranRegistration()
    setRegisteredDate(now.date)
    setRegisteredTime(now.time)
  }

  return (
    <div className="cols gap-y-0">
      <div className="field">
        <label htmlFor="inventory-name">نام کالا *</label>
        <input className="input" id="inventory-name" name="name" defaultValue={product?.name ?? ''} required />
      </div>
      <div className="field">
        <label htmlFor="inventory-categoryId">دسته *</label>
        <select
          id="inventory-categoryId"
          name="categoryId"
          value={categoryId}
          onChange={(event) => changeCategory(event.target.value)}
          required
        >
          <option value="">انتخاب دسته</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </div>
      {showTankModel && (
        <div className="field">
          <label htmlFor="inventory-tankModelId">مدل مخزن</label>
          <select
            id="inventory-tankModelId"
            name="tankModelId"
            value={tankModelId}
            onChange={(event) => setTankModelId(event.target.value)}
          >
            <option value="">بدون مدل</option>
            {tankModels.map((model) => (
              <option key={model.id} value={model.id}>{model.name}</option>
            ))}
            {!model2026 && <option value="new-2026">۲۰۲۶</option>}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor="inventory-salePrice">قیمت فروش، تومان</label>
        <AmountInput id="inventory-salePrice" name="salePrice" defaultValue={product?.salePrice ?? ''} />
      </div>
      <div className="field">
        <label htmlFor="inventory-purchasePrice">قیمت خرید، تومان</label>
        <AmountInput id="inventory-purchasePrice" name="purchasePrice" defaultValue={product?.purchasePrice ?? ''} />
      </div>
      <div className="field">
        <label htmlFor="inventory-stock">{product ? 'موجودی' : 'موجودی اولیه'}</label>
        <input className="input ltr" id="inventory-stock" name="stock" defaultValue={product?.stock ?? 0} required />
      </div>
      <div className="field">
        <label htmlFor="inventory-lowStock">حد هشدار موجودی</label>
        <input className="input ltr" id="inventory-lowStock" name="lowStock" defaultValue={product?.lowStock ?? 3} />
      </div>
      <div className="field check">
        <input type="checkbox" name="isService" defaultChecked={product?.isService} id="isService" />
        <label htmlFor="isService">خدمات است و موجودی ندارد</label>
      </div>
      <div className="cols col-span-full">
        <div className="field">
          <label htmlFor="inventory-registeredDate">تاریخ ثبت</label>
          <input
            className="input ltr"
            id="inventory-registeredDate"
            name="registeredDate"
            value={registeredDate}
            onChange={(event) => setRegisteredDate(event.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="inventory-registeredTime">ساعت ثبت</label>
          <div className="flex items-center gap-2">
            <input
              type="time"
              className="input ltr min-w-0 flex-1"
              id="inventory-registeredTime"
              name="registeredTime"
              value={registeredTime}
              onChange={(event) => setRegisteredTime(event.target.value)}
              required
            />
            <Button type="button" variant="secondary" size="sm" onClick={setNow}>اکنون</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
