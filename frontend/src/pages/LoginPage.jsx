import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login as loginApi } from '../api/auth'
import useAuthStore from '../store/authStore'

// ── Icons ─────────────────────────────────────────────────────────────────────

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

function BotIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="8" width="18" height="12" rx="4" />
      <circle cx="9" cy="14" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="14" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9 18h6" />
      <path d="M8 8V5" /><path d="M16 8V5" /><path d="M12 8V3" />
    </svg>
  )
}

// ── Testimonial card ──────────────────────────────────────────────────────────

function TestimonialCard({ delay }) {
  return (
    <div className="animate-fade-up rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex gap-0.5 mb-3">
        {[...Array(5)].map((_, i) => (
          <svg key={i} className="h-3.5 w-3.5 text-amber-400" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        ))}
      </div>
      <p className="text-sm leading-relaxed text-slate-300">
        «Запустили бота для записи клиентов за один вечер. Заявки теперь приходят прямо в Telegram — очень удобно.»
      </p>
      <div className="mt-4 flex items-center gap-2.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-[11px] font-bold text-white">
          А
        </div>
        <div>
          <p className="text-xs font-semibold text-white">Алия М.</p>
          <p className="text-[11px] text-slate-500">Beauty Studio, Алматы</p>
        </div>
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function LoginPage() {
  const navigate    = useNavigate()
  const storeLogin  = useAuthStore(s => s.login)

  const [form, setForm]                 = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error,  setError]              = useState('')
  const [loading, setLoading]           = useState(false)

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const data = await loginApi({ email: form.email, password: form.password })
      storeLogin(data.access_token, data.user)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.detail || 'Неверный email или пароль')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">

      {/* ── Left panel ──────────────────────────────────────────────────────── */}
      <div className="hidden lg:flex flex-col justify-between w-[460px] flex-shrink-0 relative overflow-hidden bg-gradient-to-br from-slate-900 via-[#0d1f3c] to-slate-900 px-12 py-10">
        {/* Blobs */}
        <div className="pointer-events-none absolute -top-32 -right-32 h-80 w-80 rounded-full bg-blue-600/15 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -left-20 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
        {/* Dot grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.035]"
          style={{ backgroundImage: 'radial-gradient(circle, #94a3b8 1px, transparent 1px)', backgroundSize: '28px 28px' }}
        />

        {/* Logo */}
        <Link to="/" className="relative flex items-center gap-2.5 animate-fade-in" style={{ animationDelay: '0ms' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg shadow-blue-900/50">
            <BotIcon className="h-4 w-4" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white">Boteke</span>
        </Link>

        {/* Copy */}
        <div className="relative space-y-6">
          <div className="animate-fade-up" style={{ animationDelay: '80ms' }}>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-400 mb-3">С возвращением</p>
            <h1 className="text-[38px] font-extrabold leading-[1.1] tracking-tight text-white">
              Рады видеть<br />
              <span className="bg-gradient-to-r from-sky-400 to-cyan-300 bg-clip-text text-transparent">
                вас снова
              </span>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Войдите в личный кабинет и управляйте своими Telegram-ботами.
            </p>
          </div>

          <TestimonialCard delay={280} />

          {/* Metrics */}
          <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-5 animate-fade-up" style={{ animationDelay: '420ms' }}>
            {[
              { value: '15K+', label: 'Ботов' },
              { value: '2M+',  label: 'Взаимодействий' },
              { value: '4.9★', label: 'Рейтинг' },
            ].map(m => (
              <div key={m.label}>
                <p className="text-xl font-bold text-white">{m.value}</p>
                <p className="mt-0.5 text-xs text-slate-500">{m.label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] text-slate-600 animate-fade-in" style={{ animationDelay: '600ms' }}>
          © 2025 Boteke. Все права защищены.
        </p>
      </div>

      {/* ── Right panel ─────────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col bg-white">

        {/* Mobile top bar */}
        <div className="flex h-14 items-center justify-between border-b border-slate-100 px-6 lg:hidden">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 text-white">
              <BotIcon className="h-3.5 w-3.5" />
            </div>
            <span className="font-bold text-slate-900">Boteke</span>
          </Link>
          <Link to="/register" className="text-sm font-medium text-slate-500 hover:text-blue-600 transition-colors">
            Регистрация →
          </Link>
        </div>

        {/* Desktop top-right */}
        <div className="hidden lg:flex justify-end px-10 pt-8">
          <p className="text-sm text-slate-500">
            Нет аккаунта?{' '}
            <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700 transition-colors">
              Зарегистрироваться
            </Link>
          </p>
        </div>

        {/* Form */}
        <div className="flex flex-1 items-center justify-center px-8 py-10">
          <div className="w-full max-w-[340px] animate-fade-up" style={{ animationDelay: '60ms' }}>

            <div className="mb-8">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-950">Вход в аккаунт</h2>
              <p className="mt-1.5 text-sm text-slate-500 lg:hidden">
                Нет аккаунта?{' '}
                <Link to="/register" className="font-semibold text-blue-600">Зарегистрироваться</Link>
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email</label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={set('email')}
                  required
                  className="input-field"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Пароль</label>
                  <a href="#" className="text-[11px] font-medium text-blue-600 hover:text-blue-700 hover:underline transition-colors">
                    Забыли пароль?
                  </a>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Ваш пароль"
                    value={form.password}
                    onChange={set('password')}
                    required
                    className="input-field pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    <IconEye open={showPassword} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/20 transition-all hover:-translate-y-0.5 hover:shadow-blue-500/30 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? <span className="flex items-center justify-center gap-2"><Spinner />Входим...</span>
                  : 'Войти'
                }
              </button>

            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-100" />
              <span className="text-xs font-medium text-slate-400">или</span>
              <div className="h-px flex-1 bg-slate-100" />
            </div>

            <button className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50">
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Войти через Google
            </button>

          </div>
        </div>
      </div>

    </div>
  )
}
