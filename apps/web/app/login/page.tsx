import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'
import { loginAction } from './actions'

export default async function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await getSessionUser()
  if (user) redirect('/dashboard')
  return (
    <div className="login">
      <div className="loginbox">
        <div className="logo">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
            <path d="M12 2c1 4-4 5.5-4 10a4 4 0 0 0 8 0c0-2-1-3-1.5-4-.4 1.4-1.6 1.8-2 1.6.7-1.4.4-3.4-.5-7.6z" fill="#fff" />
            <path d="M12 22c-4 0-7-2.8-7-7 0-2 1-3.7 2-4.7 0 1.2.6 2.2 1.5 2.7C8 15.5 9 17 12 17s4-1.5 4.5-4c.9-.5 1.5-1.5 1.5-2.7 1 1 2 2.7 2 4.7 0 4.2-3 7-7 7z" fill="#fff" opacity=".55" />
          </svg>
        </div>
        <h1>شعله</h1>
        <p>برای ورود، شماره موبایل و رمز عبور خود را وارد کنید</p>
        {searchParams.error ? <div className="err">شماره یا رمز عبور اشتباه است</div> : null}
        <form action={loginAction}>
          <div className="field" style={{ textAlign: 'right' }}>
            <label>شماره موبایل</label>
            <input className="input" name="phone" placeholder="0912..." style={{ textAlign: 'left', direction: 'ltr' }} />
          </div>
          <div className="field" style={{ textAlign: 'right' }}>
            <label>رمز عبور</label>
            <input className="input" name="password" type="password" placeholder="••••••••" />
          </div>
          <button className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 6 }}>ورود</button>
        </form>
        <div className="pwa-hint">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></svg>
          روی موبایل از منوی مرورگر «افزودن به صفحه اصلی» را بزنید تا اپ نصب شود
        </div>
      </div>
    </div>
  )
}
