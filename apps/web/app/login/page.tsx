import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'
import { Flame } from '@/components/Logo'
import { loginAction } from './actions'
import SubmitButton from '@/components/SubmitButton'
import ActionForm from '@/components/ActionForm'
import PasswordInput from '@/components/PasswordInput'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams
  const user = await getSessionUser()
  if (user) redirect('/dashboard')
  return (
    <div className="login">
      <div className="loginbox">
        <h1 className="brand"><span className="logo"><Flame size={22} /></span>بوتان</h1>
        <p>گاز و مخازن فیروزیان</p>
        {sp.error === 'limit' ? (
          <div className="err">تلاش‌های ناموفق زیاد بود. چند دقیقه بعد دوباره امتحان کنید.</div>
        ) : sp.error ? (
          <div className="err">شماره یا رمز درست نیست.</div>
        ) : null}
        <ActionForm action={loginAction}>
          <div className="field">
            <label htmlFor="phone">شماره موبایل</label>
            <input className="input ltr" id="phone" name="phone" inputMode="tel" autoComplete="username" placeholder="09xxxxxxxxx" />
          </div>
          <div className="field">
            <label htmlFor="password">رمز عبور</label>
            <PasswordInput id="password" name="password" autoComplete="current-password" />
          </div>
          <SubmitButton variant="default" size="default" className="w-full">ورود</SubmitButton>
        </ActionForm>
      </div>
    </div>
  )
}
