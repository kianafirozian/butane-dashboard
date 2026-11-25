import { prisma } from '@butane/db'
import { requireOwner } from '@/lib/auth'
import { createUserAction, toggleUserActiveAction, resetPasswordAction, updateUserAction, deleteUserAction } from './actions'

export default async function UsersPage({ searchParams }: { searchParams: { error?: string } }) {
  await requireOwner()

  const users = await prisma.user.findMany({ orderBy: { id: 'asc' } })

  return (
    <div>
      <div className="hint">فقط شما (مالک) می‌توانید کاربر تعریف کنید. رمز هر کاربر را شخصاً به او بدهید.</div>

      {searchParams.error === 'phone' ? <div className="err">این شماره قبلاً ثبت شده است</div> : null}
      {searchParams.error === 'edit' ? <div className="err">نام و شماره موبایل الزامی است</div> : null}

      <div className="card" style={{ marginBottom: 12 }}>
        <h3>کاربران</h3>
        {users.map((u) => (
          <div key={u.id} style={{ marginBottom: 8 }}>
            <div className="user" style={{ marginBottom: 0 }}>
              <div className="avatar">{u.name?.[0] || '؟'}</div>
              <div style={{ flex: 1 }}>
                <div>
                  <b>{u.name || 'بدون نام'}</b>{' '}
                  {u.role === 'OWNER'
                    ? <span className="badge warn">مالک</span>
                    : <span className="badge mut">کاربر</span>}
                </div>
                <div className="small" style={{ direction: 'ltr', textAlign: 'right' }}>{u.phone}</div>
              </div>
              {u.active
                ? <span className="badge ok">فعال</span>
                : <span className="badge bad">غیرفعال</span>}
              {u.role !== 'OWNER' && (
                <form action={toggleUserActiveAction}>
                  <input type="hidden" name="id" value={u.id} />
                  <button className="btn sm">{u.active ? 'غیرفعال کردن' : 'فعال کردن'}</button>
                </form>
              )}
              {u.role !== 'OWNER' && (
                <form action={deleteUserAction}>
                  <input type="hidden" name="id" value={u.id} />
                  <button className="btn sm danger">حذف</button>
                </form>
              )}
            </div>
            {u.role !== 'OWNER' && (
              <details className="acc" style={{ marginTop: 6 }}>
                <summary>ویرایش کاربر</summary>
                <form action={updateUserAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input type="hidden" name="id" value={u.id} />
                  <input className="input" name="name" defaultValue={u.name || ''} placeholder="نام" style={{ flex: 1, minWidth: 120 }} />
                  <input className="input" name="phone" defaultValue={u.phone} placeholder="شماره موبایل" style={{ flex: 1, minWidth: 140, direction: 'ltr', textAlign: 'left' }} />
                  <button className="btn sm">ذخیره</button>
                </form>
              </details>
            )}
            {u.role !== 'OWNER' && (
              <details className="acc" style={{ marginTop: 6 }}>
                <summary>تغییر رمز</summary>
                <form action={resetPasswordAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input type="hidden" name="id" value={u.id} />
                  <input className="input" name="newPassword" type="password" placeholder="رمز جدید" style={{ flex: 1, minWidth: 140, direction: 'ltr', textAlign: 'left' }} />
                  <button className="btn sm">ذخیره رمز</button>
                </form>
              </details>
            )}
          </div>
        ))}
        {users.length === 0 && <div className="small">کاربری ثبت نشده است</div>}
      </div>

      <div className="card">
        <h3>تعریف کاربر جدید</h3>
        <form action={createUserAction}>
          <div className="cols">
            <div className="field">
              <label>شماره موبایل</label>
              <input className="input" name="phone" required style={{ direction: 'ltr', textAlign: 'left' }} placeholder="0912..." />
            </div>
            <div className="field">
              <label>رمز عبور</label>
              <input className="input" name="password" type="password" required style={{ direction: 'ltr', textAlign: 'left' }} />
            </div>
          </div>
          <div className="field"><label>نام</label><input className="input" name="name" /></div>
          <button className="btn primary">ایجاد کاربر</button>
        </form>
      </div>
    </div>
  )
}
