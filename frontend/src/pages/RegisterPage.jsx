import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { register } from '../api/auth'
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

function AppScreenshot() {
  return (
    <div className="relative w-full max-w-lg mx-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* window chrome */}
        <div className="bg-slate-50 border-b border-slate-100 px-4 py-3 flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-400" />
          <div className="w-3 h-3 rounded-full bg-yellow-400" />
          <div className="w-3 h-3 rounded-full bg-green-400" />
          <div className="flex-1 mx-4">
            <div className="bg-white rounded-md px-3 py-1 text-[11px] text-slate-400 border border-slate-200 text-center">app.boteke.io/builder</div>
          </div>
        </div>
        {/* app content */}
        <div className="flex h-48">
          {/* sidebar */}
          <div className="w-40 border-r border-slate-100 p-3 space-y-1">
            <div className="text-[10px] text-slate-400 font-medium px-2 mb-2">МОИ БОТЫ</div>
            {['Beauty Studio', 'Автомойка'].map((name, i) => (
              <div key={name} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] ${i === 0 ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-600'}`}>
                <div className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] ${i === 0 ? 'bg-blue-100' : 'bg-slate-100'}`}>{i === 0 ? '💅' : '🚗'}</div>
                {name}
              </div>
            ))}
          </div>
          {/* main */}
          <div className="flex-1 p-3">
            <div className="text-[11px] font-semibold text-slate-700 mb-2">Конструктор бота</div>
            <div className="space-y-1.5">
              {[
                { icon: '👋', label: 'Приветствие', color: 'bg-blue-50 border-blue-100 text-blue-700' },
                { icon: '🔘', label: 'Кнопки меню', color: 'bg-purple-50 border-purple-100 text-purple-700' },
                { icon: '📋', label: 'Форма заявки', color: 'bg-green-50 border-green-100 text-green-700' },
              ].map(item => (
                <div key={item.label} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[10px] font-medium ${item.color}`}>
                  <span>{item.icon}</span>{item.label}
                </div>
              ))}
            </div>
          </div>
          {/* phone preview */}
          <div className="w-28 border-l border-slate-100 p-2 flex items-center justify-center">
            <div className="w-20 bg-slate-900 rounded-2xl p-1.5 space-y-1">
              <div className="bg-[#2AABEE] rounded-t-xl px-1.5 py-1">
                <div className="text-[8px] text-white font-medium">Beauty Bot</div>
              </div>
              <div className="space-y-0.5 px-0.5">
                {['💅 Маникюр', '📅 Записаться'].map(b => (
                  <div key={b} className="bg-[#2AABEE]/80 rounded px-1 py-0.5 text-[7px] text-white text-center">{b}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Telegram badge */}
      <div className="absolute -right-4 top-1/2 -translate-y-1/2 bg-[#2AABEE] text-white rounded-xl px-3 py-2 shadow-lg">
        <div className="text-[10px] font-semibold">✈️ Telegram</div>
        <div className="text-[9px] opacity-80">Подключён</div>
      </div>
    </div>
  )
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const login = useAuthStore(s => s.login)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!agreed) { setError('Примите условия использования'); return }
    setLoading(true); setError('')
    try {
      const data = await register({ name: form.name, email: form.email, password: form.password })
      login(data.access_token, data.user)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка регистрации')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Navbar */}
      <nav className="border-b border-slate-100 px-8 h-16 flex items-center justify-between flex-shrink-0">
        <Logo />
        <div className="hidden md:flex items-center gap-8">
          {['Возможности', 'FAQ'].map(item => (
            <a key={item} href={`/#${item}`} className="text-sm text-slate-500 hover:text-slate-900 transition-colors">{item}</a>
          ))}
        </div>
        <Link to="/login" className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors">
          <span>→</span> Войти
        </Link>
      </nav>

      {/* Main */}
      <div className="flex-1 flex">
        {/* Left side */}
        <div className="hidden lg:flex flex-col justify-between flex-1 px-16 py-12 bg-slate-50/50">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 leading-[1.15] mb-4">
              Создайте Telegram-бота<br />за несколько минут
            </h1>
            <p className="text-slate-500 text-base mb-10">
              Запустите бота без кода и получайте заявки от клиентов.
            </p>
            <AppScreenshot />
          </div>
          {/* Badges */}
          <div className="flex items-center gap-6 mt-8">
            {[
              { icon: '⚡', label: 'Без кода' },
              { icon: '🚀', label: 'Запуск за 5 минут' },
              { icon: '🎁', label: 'Бесплатно' },
            ].map(b => (
              <div key={b.label} className="flex items-center gap-2 text-sm text-slate-500">
                <span>{b.icon}</span>
                <span>{b.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right side — form */}
        <div className="flex items-center justify-center w-full lg:w-[480px] flex-shrink-0 px-8 py-12">
          <div className="w-full max-w-sm">
            <h2 className="text-2xl font-bold text-slate-900 mb-1">Регистрация</h2>
            <p className="text-slate-500 text-sm mb-8">Создайте аккаунт и начните работу.</p>

            {error && (
              <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-3 mb-5">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">👤</span>
                <input
                  type="text"
                  placeholder="Имя"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  required
                  className="input-field pl-10"
                />
              </div>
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

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={e => setAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 accent-blue-600"
                />
                <span className="text-xs text-slate-500 leading-relaxed">
                  Я принимаю <a href="#" className="text-blue-600 hover:underline">условия</a> и{' '}
                  <a href="#" className="text-blue-600 hover:underline">политику конфиденциальности</a>
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3 text-base rounded-xl mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? 'Создаём аккаунт...' : 'Создать аккаунт'}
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
              Уже есть аккаунт?{' '}
              <Link to="/login" className="text-blue-600 font-medium hover:underline">Войти</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
