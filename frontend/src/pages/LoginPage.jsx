import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login as loginApi } from '../api/auth'
import useAuthStore from '../store/authStore'

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
        <span className="text-white text-base">🤖</span>
      </div>
      <span className="font-bold text-slate-900 text-lg tracking-tight">Boteke</span>
    </div>
  )
}

export default function LoginPage() {
  const navigate = useNavigate()
  const storeLogin = useAuthStore(s => s.login)
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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
    <div className="min-h-screen bg-white flex flex-col">
      {/* Navbar */}
      <nav className="border-b border-slate-100 px-8 h-16 flex items-center justify-between flex-shrink-0">
        <Logo />
        <Link to="/register" className="btn-primary text-sm">Попробовать бесплатно</Link>
      </nav>

      {/* Main */}
      <div className="flex-1 flex">
        {/* Left decorative side */}
        <div className="hidden lg:flex flex-col justify-center items-center flex-1 bg-gradient-to-br from-blue-600 to-blue-700 px-16 py-12 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="absolute rounded-full border border-white"
                style={{
                  width: `${100 + i * 80}px`,
                  height: `${100 + i * 80}px`,
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                }}
              />
            ))}
          </div>
          <div className="relative text-center">
            <div className="w-20 h-20 bg-white/20 rounded-3xl flex items-center justify-center text-4xl mx-auto mb-6">🤖</div>
            <h2 className="text-3xl font-bold text-white mb-3">С возвращением!</h2>
            <p className="text-blue-100 text-base max-w-xs">
              Войдите в личный кабинет, чтобы управлять своими Telegram-ботами
            </p>
            <div className="mt-10 grid grid-cols-3 gap-4 text-center">
              {[
                { value: '500+', label: 'Ботов' },
                { value: '12k+', label: 'Заявок' },
                { value: '200+', label: 'Клиентов' },
              ].map(s => (
                <div key={s.label} className="bg-white/10 rounded-2xl px-4 py-3">
                  <p className="text-2xl font-bold text-white">{s.value}</p>
                  <p className="text-xs text-blue-200 mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right side — form */}
        <div className="flex items-center justify-center w-full lg:w-[480px] flex-shrink-0 px-8 py-12">
          <div className="w-full max-w-sm">
            <h2 className="text-2xl font-bold text-slate-900 mb-1">Вход в аккаунт</h2>
            <p className="text-slate-500 text-sm mb-8">Введите данные для входа.</p>

            {error && (
              <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-3 mb-5">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">✉️</span>
                <input
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  required
                  className="input-field pl-10"
                />
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔒</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Пароль"
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  required
                  className="input-field pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm"
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>

              <div className="flex justify-end">
                <a href="#" className="text-xs text-blue-600 hover:underline">Забыли пароль?</a>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3 text-base rounded-xl disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? 'Входим...' : 'Войти'}
              </button>
            </form>

            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-slate-100" />
              <span className="text-xs text-slate-400">или</span>
              <div className="flex-1 h-px bg-slate-100" />
            </div>

            <button className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Войти через Google
            </button>

            <p className="text-center text-sm text-slate-500 mt-6">
              Нет аккаунта?{' '}
              <Link to="/register" className="text-blue-600 font-medium hover:underline">Зарегистрироваться</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
