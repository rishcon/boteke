import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login as loginApi } from '../api/auth'
import useAuthStore from '../store/authStore'
import { useT } from '../i18n/useT'
import { LangToggle } from '../components/ui/LangToggle'

function IconEye({ open }) {
  return open ? (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  )
}

export default function LoginPage() {
  const t = useT()
  const navigate = useNavigate()
  const storeLogin = useAuthStore(s => s.login)

  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = key => e => setForm(v => ({ ...v, [key]: e.target.value }))

  const handleSubmit = async e => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const data = await loginApi({ email: form.email, password: form.password })
      storeLogin(data.access_token, data.user)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.detail || t('Неверный email или пароль', 'Email немесе құпия сөз қате'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8fb] px-5 py-6 text-slate-950">
      <div className="mx-auto flex min-h-[calc(100vh-48px)] w-full max-w-5xl flex-col">
        <header className="flex items-center justify-between">
          <Link to="/" className="text-xl font-extrabold tracking-tight text-slate-950">Boteke</Link>
          <div className="flex items-center gap-3">
            <LangToggle />
            <Link to="/register" className="text-sm font-semibold text-blue-600 transition hover:text-blue-700">
              {t('Регистрация', 'Тіркелу')}
            </Link>
          </div>
        </header>

        <section className="flex flex-1 items-center justify-center py-8">
          <div className="grid w-full max-w-4xl items-center gap-8 lg:grid-cols-[minmax(0,360px)_minmax(340px,420px)] lg:gap-14">
            <div className="mx-auto flex max-w-[300px] flex-col items-center text-center lg:max-w-[360px]">
              <img src="/auth-bot.png" alt="Boteke" className="h-44 w-44 object-contain drop-shadow-[0_22px_38px_rgba(37,99,235,0.18)] sm:h-56 sm:w-56 lg:h-72 lg:w-72" onError={e => { e.currentTarget.src = '/boteke.png' }} />
              <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
                {t('Добро пожаловать', 'Қош келдіңіз')}
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {t('Войдите в аккаунт, чтобы управлять своими Telegram-ботами.', 'Telegram-боттарыңызды басқару үшін аккаунтыңызға кіріңіз.')}
              </p>
            </div>

            <div className="mx-auto w-full max-w-[400px] rounded-[28px] border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/70 sm:p-8">
              <div className="mb-7">
                <h2 className="text-2xl font-extrabold tracking-tight">{t('Вход', 'Кіру')}</h2>
                <p className="mt-2 text-sm text-slate-500">
                  {t('Нет аккаунта?', 'Аккаунт жоқ па?')}{' '}
                  <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
                    {t('Создать аккаунт', 'Аккаунт жасаңыз')}
                  </Link>
                </p>
              </div>

              {error && <div className="mb-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email</label>
                  <input type="email" placeholder="you@example.com" value={form.email} onChange={set('email')} required className="input-field" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">{t('Пароль', 'Құпия сөз')}</label>
                  <div className="relative">
                    <input type={showPassword ? 'text' : 'password'} placeholder={t('Ваш пароль', 'Құпия сөзіңіз')} value={form.password} onChange={set('password')} required className="input-field pr-10" />
                    <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      <IconEye open={showPassword} />
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={loading} className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-60">
                  {loading ? <span className="flex items-center justify-center gap-2"><Spinner />{t('Входим...', 'Кіруде...')}</span> : t('Войти', 'Кіру')}
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
