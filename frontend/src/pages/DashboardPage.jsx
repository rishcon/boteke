import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getBots, createBot } from '../api/bots'
import useAuthStore from '../store/authStore'

// ─── SVG icon system ────────────────────────────────────────────────────────

function Ico({ size = 16, className = '', children }) {
  return (
    <svg
      width={size} height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  )
}

const IcoSend = (p) => (
  <Ico {...p}>
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </Ico>
)
const IcoPlus = (p) => (
  <Ico {...p}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </Ico>
)
const IcoLogout = (p) => (
  <Ico {...p}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </Ico>
)
const IcoChevron = (p) => (
  <Ico {...p}>
    <polyline points="9 18 15 12 9 6" />
  </Ico>
)
const IcoGear = (p) => (
  <Ico {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </Ico>
)

// ─── Avatar helpers ──────────────────────────────────────────────────────────

const PALETTE = [
  { bg: '#dbeafe', fg: '#1e40af' },
  { bg: '#ede9fe', fg: '#5b21b6' },
  { bg: '#d1fae5', fg: '#065f46' },
  { bg: '#fef3c7', fg: '#78350f' },
  { bg: '#fce7f3', fg: '#831843' },
  { bg: '#cffafe', fg: '#164e63' },
  { bg: '#fef2f2', fg: '#7f1d1d' },
  { bg: '#f0fdf4', fg: '#14532d' },
]

function avatarColor(name) {
  let h = 0
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
  return PALETTE[Math.abs(h) % PALETTE.length]
}

function initials(name) {
  return name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

// ─── Navbar ──────────────────────────────────────────────────────────────────

function Navbar({ user, onLogout }) {
  return (
    <header className="h-14 bg-white border-b border-slate-200 flex-shrink-0">
      <div className="max-w-6xl mx-auto h-full px-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-blue-600 rounded-md flex items-center justify-center text-white flex-shrink-0">
            <IcoSend size={13} />
          </div>
          <span className="text-[15px] font-semibold text-slate-900 tracking-tight">Boteke</span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-slate-600 bg-slate-100 flex-shrink-0 select-none"
          >
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          <span className="text-sm text-slate-700 font-medium hidden sm:block">{user?.name}</span>
          <button
            onClick={onLogout}
            title="Выйти"
            className="ml-1 w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <IcoLogout size={14} />
          </button>
        </div>
      </div>
    </header>
  )
}

// ─── Bot card ────────────────────────────────────────────────────────────────

function BotCard({ bot, index }) {
  const av = avatarColor(bot.name)
  const ini = initials(bot.name)

  return (
    <div
      className="bot-card card-animate bg-white rounded-xl border border-slate-200 flex flex-col"
      style={{ animationDelay: `${index * 55}ms` }}
    >
      <div className="p-5 flex flex-col flex-1">
        {/* Row 1: avatar + status */}
        <div className="flex items-start justify-between mb-4">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold tracking-wide flex-shrink-0"
            style={{ background: av.bg, color: av.fg }}
          >
            {ini}
          </div>

          <span
            className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full"
            style={
              bot.is_active
                ? { background: '#dcfce7', color: '#15803d' }
                : { background: '#f1f5f9', color: '#94a3b8' }
            }
          >
            <span
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{ background: bot.is_active ? '#22c55e' : '#cbd5e1' }}
            />
            {bot.is_active ? 'Активен' : 'Не подключён'}
          </span>
        </div>

        {/* Row 2: name + handle */}
        <div className="mb-4">
          <p className="text-[15px] font-semibold text-slate-900 leading-tight mb-0.5">{bot.name}</p>
          {bot.telegram_username
            ? <p className="text-xs text-slate-400">@{bot.telegram_username}</p>
            : <p className="text-xs text-slate-300 italic">Telegram не привязан</p>
          }
        </div>

        {/* Row 3: stats */}
        <div className="flex items-center gap-1 text-xs text-slate-500 border-t border-slate-100 pt-3 mb-4">
          <span className="font-semibold text-slate-700">{bot.leads_count ?? 0}</span>
          <span>заявок</span>
          <span className="mx-1.5 text-slate-200">·</span>
          <span className="font-semibold text-slate-700">{bot.buttons_count ?? 0}</span>
          <span>кнопок</span>
        </div>

        {/* Row 4: actions */}
        <div className="flex gap-2 mt-auto">
          <Link
            to={`/bots/${bot.id}/builder`}
            className="flex-1 inline-flex items-center justify-center gap-1 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            Редактор
            <IcoChevron size={12} />
          </Link>
          <Link
            to={`/bots/${bot.id}/leads`}
            className="flex-1 inline-flex items-center justify-center py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            {bot.leads_count > 0 ? `Заявки (${bot.leads_count})` : 'Заявки'}
          </Link>
          <Link
            to={`/bots/${bot.id}/connect`}
            title="Настройки"
            className="w-9 inline-flex items-center justify-center text-slate-400 bg-slate-100 hover:bg-slate-200 hover:text-slate-600 rounded-lg transition-colors"
          >
            <IcoGear size={14} />
          </Link>
        </div>
      </div>
    </div>
  )
}

// ─── Create card ─────────────────────────────────────────────────────────────

function CreateCard({ onClick, index }) {
  return (
    <button
      onClick={onClick}
      className="card-animate rounded-xl border-2 border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition-all flex flex-col items-center justify-center gap-3 min-h-[214px] group"
      style={{ animationDelay: `${index * 55}ms` }}
    >
      <div className="w-9 h-9 rounded-lg bg-slate-100 group-hover:bg-blue-100 flex items-center justify-center text-slate-400 group-hover:text-blue-600 transition-all">
        <IcoPlus size={16} />
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-slate-500 group-hover:text-blue-700 transition-colors leading-none">
          Создать бота
        </p>
        <p className="text-xs text-slate-400 mt-1">Новый Telegram-бот</p>
      </div>
    </button>
  )
}

// ─── Skeleton ────────────────────────────────────────────────────────────────

function SkeletonCard({ index }) {
  return (
    <div
      className="card-animate bg-white rounded-xl border border-slate-200 p-5 space-y-4"
      style={{ animationDelay: `${index * 55}ms` }}
    >
      <div className="flex items-start justify-between">
        <div className="skeleton w-10 h-10 rounded-lg" />
        <div className="skeleton w-24 h-5 rounded-full" />
      </div>
      <div className="space-y-2 pt-1">
        <div className="skeleton w-3/5 h-4 rounded-md" />
        <div className="skeleton w-2/5 h-3 rounded-md" />
      </div>
      <div className="skeleton w-full h-px rounded" />
      <div className="skeleton w-1/2 h-3 rounded-md" />
      <div className="flex gap-2">
        <div className="skeleton flex-1 h-9 rounded-lg" />
        <div className="skeleton flex-1 h-9 rounded-lg" />
        <div className="skeleton w-9 h-9 rounded-lg" />
      </div>
    </div>
  )
}

// ─── Empty state ─────────────────────────────────────────────────────────────

function EmptyState({ onCreate }) {
  return (
    <div className="card-animate flex flex-col items-center justify-center py-20 text-center">
      <img
        src="/bot-empty.png"
        alt=""
        className="w-80 h-80 object-contain mb-6 select-none"
        draggable={false}
      />
      <h3 className="text-base font-semibold text-slate-900 mb-1.5">Нет ботов</h3>
      <p className="text-sm text-slate-500 max-w-xs mb-6 leading-relaxed">
        Создайте первого Telegram-бота — подключите его, настройте меню и начните принимать заявки
      </p>
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
      >
        <IcoPlus size={14} />
        Создать бота
      </button>
    </div>
  )
}

// ─── Modal ───────────────────────────────────────────────────────────────────

function CreateBotModal({ onClose, onCreated }) {
  const [name, setName] = useState('')
  const [greeting, setGreeting] = useState('Добро пожаловать! Выберите нужный раздел:')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const bot = await createBot({ name, greeting_text: greeting })
      onCreated(bot)
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка при создании бота')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="modal-animate bg-white w-full sm:max-w-[420px] rounded-t-2xl sm:rounded-2xl overflow-hidden"
        style={{ boxShadow: '0 20px 60px rgba(0,0,0,0.15), 0 4px 16px rgba(0,0,0,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Modal header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <p className="text-[15px] font-semibold text-slate-900">Новый бот</p>
            <p className="text-xs text-slate-400 mt-0.5">Заполните базовые настройки</p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all text-lg leading-none"
          >
            ×
          </button>
        </div>

        {/* Modal body */}
        <div className="px-5 py-4">
          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3.5 py-2.5 mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                Название
              </label>
              <input
                type="text"
                placeholder="Например: Beauty Studio Bot"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                autoFocus
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                Приветствие
              </label>
              <textarea
                placeholder="Текст при команде /start"
                value={greeting}
                onChange={e => setGreeting(e.target.value)}
                rows={3}
                className="input-field resize-none"
              />
            </div>
            <div className="flex gap-2.5 pt-1.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Создаём...' : 'Создать'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const [bots, setBots] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)

  useEffect(() => {
    getBots().then(setBots).finally(() => setLoading(false))
  }, [])

  const handleLogout  = () => { logout(); navigate('/login') }
  const handleCreated = (bot) => { setShowCreate(false); navigate(`/bots/${bot.id}/builder`) }

  const activeBots  = bots.filter(b => b.is_active).length
  const totalLeads  = bots.reduce((s, b) => s + (b.leads_count || 0), 0)

  function metaLine() {
    if (!bots.length) return null
    const parts = []
    const n = bots.length
    parts.push(`${n} ${n === 1 ? 'бот' : n < 5 ? 'бота' : 'ботов'}`)
    if (activeBots > 0) parts.push(`${activeBots} активных`)
    if (totalLeads  > 0) parts.push(`${totalLeads} заявок`)
    return parts.join(' · ')
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar user={user} onLogout={handleLogout} />

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-8">
        {/* Header */}
        <div
          className="flex items-start sm:items-center justify-between gap-4 mb-7 animate-fade-up"
          style={{ animationDuration: '0.45s' }}
        >
          <div>
            <h1 className="text-xl font-bold text-slate-900 leading-tight">Мои боты</h1>
            {metaLine() && (
              <p className="text-sm text-slate-500 mt-0.5">{metaLine()}</p>
            )}
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex-shrink-0"
          >
            <IcoPlus size={13} />
            Создать бота
          </button>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonCard index={0} />
            <SkeletonCard index={1} />
            <SkeletonCard index={2} />
          </div>
        ) : bots.length === 0 ? (
          <EmptyState onCreate={() => setShowCreate(true)} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bots.map((bot, i) => <BotCard key={bot.id} bot={bot} index={i} />)}
            <CreateCard onClick={() => setShowCreate(true)} index={bots.length} />
          </div>
        )}
      </main>

      {showCreate && (
        <CreateBotModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />
      )}
    </div>
  )
}
