'use client'

import { useState } from 'react'
import AmountInput from '@/components/AmountInput'
import { isTankCategory } from '@/lib/inventory-filter'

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
}: {
  categories: Category[]
  tankModels: TankModel[]
  product: ProductDefaults | null
}) {
  const [categoryId, setCategoryId] = useState(product ? String(product.categoryId) : '')
  const [tankModelId, setTankModelId] = useState(product?.tankModelId ? String(product.tankModelId) : '')
  const selectedCategory = categories.find((category) => String(category.id) === categoryId)
  const showTankModel = isTankCategory(selectedCategory?.name)

  function changeCategory(value: string) {
    setCategoryId(value)
    const next = categories.find((category) => String(category.id) === value)
    if (!isTankCategory(next?.name)) setTankModelId('')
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
    </div>
  )
}
