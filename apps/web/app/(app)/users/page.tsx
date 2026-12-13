import { db, users as tUsers, asc } from '@butane/db'
import { requireOwner } from '@/lib/auth'
import { createUserAction, toggleUserActiveAction, resetPasswordAction, updateUserAction, deleteUserAction } from './actions'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import SubmitButton from '@/components/SubmitButton'
import ActionForm from '@/components/ActionForm'

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams
  await requireOwner()

  const users = await db.query.users.findMany({ orderBy: asc(tUsers.id) })
  const others = users.filter((u) => u.role !== 'OWNER')

  return (
    <div>
      {sp.error === 'phone' ? <div className="err">این شماره قبلاً ثبت شده.</div> : null}
      {sp.error === 'edit' ? <div className="err">نام و موبایل لازم است.</div> : null}
      {sp.error === 'password' ? <div className="err">رمز باید حداقل ۸ کاراکتر باشد.</div> : null}

      <div className="card table-wrap" style={{ marginBottom: 14 }}>
        <table>
          <thead><tr><th>نام</th><th>موبایل</th><th>نقش</th><th>وضعیت</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name || 'بی‌نام'}</td>
                <td><span dir="ltr">{u.phone}</span></td>
                <td>{u.role === 'OWNER' ? 'مالک' : 'کاربر'}</td>
                <td>{u.active ? <span className="small">فعال</span> : <span className="badge bad">غیرفعال</span>}</td>
                <td>
                  {u.role !== 'OWNER' && (
                    <div className="row-actions">
                      <ActionForm action={toggleUserActiveAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <SubmitButton variant="ghost" size="sm">{u.active ? 'غیرفعال کن' : 'فعال کن'}</SubmitButton>
                      </ActionForm>
                      <ActionForm action={deleteUserAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <ConfirmSubmit label="حذف" size="sm" title="حذف کاربر" description={`کاربر ${u.name || u.phone} حذف شود؟ دیگر نمی‌تواند وارد شود.`} confirmLabel="بله، حذف کن" />
                      </ActionForm>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan={5} className="empty">کاربری نیست.</td></tr>}
          </tbody>
        </table>
      </div>

      {others.map((u) => (
        <details className="acc" key={u.id}>
          <summary>ویرایش {u.name || u.phone}</summary>
          <ActionForm action={updateUserAction} className="toolbar">
            <input type="hidden" name="id" value={u.id} />
            <input className="input" name="name" defaultValue={u.name || ''} placeholder="نام" />
            <input className="input ltr" name="phone" defaultValue={u.phone} placeholder="موبایل" />
            <SubmitButton variant="secondary" size="md">ذخیره</SubmitButton>
          </ActionForm>
          <ActionForm action={resetPasswordAction} className="toolbar" style={{ marginBottom: 0 }}>
            <input type="hidden" name="id" value={u.id} />
            <input className="input ltr" name="newPassword" type="password" placeholder="رمز جدید" autoComplete="new-password" />
            <SubmitButton variant="secondary" size="md">تغییر رمز</SubmitButton>
          </ActionForm>
        </details>
      ))}

      <div className="card narrow" style={{ marginTop: 14 }}>
        <h3>کاربر جدید</h3>
        <ActionForm action={createUserAction}>
          <div className="cols">
            <div className="field">
              <label>شماره موبایل</label>
              <input className="input ltr" name="phone" required inputMode="tel" placeholder="09xxxxxxxxx" />
            </div>
            <div className="field">
              <label>رمز عبور</label>
              <input className="input ltr" name="password" type="password" required autoComplete="new-password" />
            </div>
          </div>
          <div className="field"><label>نام</label><input className="input" name="name" /></div>
          <SubmitButton variant="default" size="default">افزودن</SubmitButton>
        </ActionForm>
      </div>
    </div>
  )
}
