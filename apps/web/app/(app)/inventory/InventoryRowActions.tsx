'use client'

import Link from 'next/link'
import { Pencil, Trash2 } from 'lucide-react'
import ActionForm from '@/components/ActionForm'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import { Button } from '@/components/ui/button'
import styles from './inventory.module.css'

type Props = {
  id: number
  name: string
  editHref: string
  deleteAction: (formData: FormData) => void | Promise<void>
  deleteTitle: string
  deleteDescription: string
  canDelete?: boolean
}

export default function InventoryRowActions({
  id,
  name,
  editHref,
  deleteAction,
  deleteTitle,
  deleteDescription,
  canDelete = true,
}: Props) {
  return (
    <div className={styles.rowActions}>
      <Button asChild size="md" variant="secondary" className="px-3">
        <Link href={editHref} replace scroll={false} aria-label={`ویرایش ${name}`}>
          <Pencil size={16} aria-hidden /><span>ویرایش</span>
        </Link>
      </Button>
      {canDelete ? (
        <ActionForm action={deleteAction}>
          <input type="hidden" name="id" value={id} />
          <ConfirmSubmit icon={<Trash2 aria-hidden />} ariaLabel={`حذف ${name}`} variant="ghost" size="icon"
            className="hover:bg-destructive-surface hover:text-destructive" title={deleteTitle}
            description={deleteDescription} confirmLabel="حذف کن" />
        </ActionForm>
      ) : null}
    </div>
  )
}
