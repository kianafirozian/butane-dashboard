import { redirect } from 'next/navigation'
import { db, users as tUsers, asc } from '@butane/db'
import { requireOwner, clearSession } from '@/lib/auth'
import { createUserAction, toggleUserActiveAction, resetPasswordAction, updateUserAction, deleteUserAction } from './actions'
import ConfirmSubmit from '@/components/ConfirmSubmit'
import LogoutButton from '@/components/LogoutButton'
import { Button } from '@/components/ui/button'

async function logout() {
  'use server'
  await clearSession()
  redirect('/login')
}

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
                      <form action={toggleUserActiveAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <Button type="submit" variant="ghost" size="sm">{u.active ? 'غیرفعال کن' : 'فعال کن'}</Button>
                      </form>
                      <form action={deleteUserAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <ConfirmSubmit label="حذف" size="sm" title="حذف کاربر" description={`کاربر ${u.name || u.phone} حذف شود؟ دیگر نمی‌تواند وارد شود.`} confirmLabel="بله، حذف کن" />
                      </form>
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
          <form action={updateUserAction} className="toolbar">
            <input type="hidden" name="id" value={u.id} />
            <input className="input" name="name" defaultValue={u.name || ''} placeholder="نام" />
            <input className="input ltr" name="phone" defaultValue={u.phone} placeholder="موبایل" />
            <Button type="submit" variant="secondary" size="md">ذخیره</Button>
          </form>
          <form action={resetPasswordAction} className="toolbar" style={{ marginBottom: 0 }}>
            <input type="hidden" name="id" value={u.id} />
            <input className="input ltr" name="newPassword" type="password" placeholder="رمز جدید" autoComplete="new-password" />
            <Button type="submit" variant="secondary" size="md">تغییر رمز</Button>
          </form>
        </details>
      ))}

      <div className="card narrow" style={{ margin: '14px 0 0' }}>
        <h3>کاربر جدید</h3>
        <form action={createUserAction}>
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
          <Button type="submit" variant="default" size="default">افزودن</Button>
        </form>
      </div>

      <div className="rowsplit" style={{ marginTop: 14 }}>
        <span className="small">خروج از حساب</span>
        <LogoutButton action={logout} />
      </div>
    </div>
  )
}
