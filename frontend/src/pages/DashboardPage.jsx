import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ClipboardList, LogOut, Pencil, Plus, Send,
  Sparkles, Trash2, TrendingUp, Zap,
} from 'lucide-react'
import { getBots, createBot, deleteBot } from '../api/bots'
import useAuthStore from '../store/authStore'
import { useT } from '../i18n/useT'
import { LangToggle } from '../components/ui/LangToggle'
import { ConnectModal } from '../components/builder/ConnectModal'
import { LeadsModal } from '../components/builder/LeadsModal'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const PALETTE = [
  { bg: '#dbeafe', fg: '#1e40af' }, { bg: '#ede9fe', fg: '#5b21b6' },
  { bg: '#d1fae5', fg: '#065f46' }, { bg: '#fef3c7', fg: '#78350f' },
  { bg: '#fce7f3', fg: '#831843' }, { bg: '#cffafe', fg: '#164e63' },
  { bg: '#fef2f2', fg: '#7f1d1d' }, { bg: '#f0fdf4', fg: '#14532d' },
]
function avatarColor(name) {
  let h = 0
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h)
  return PALETTE[Math.abs(h) % PALETTE.length]
}
function initials(name) {
  return name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
}
function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('ru', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ─── Navbar ──────────────────────────────────────────────────────────────────

function Navbar({ user, onLogout }) {
  const t = useT()
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Send size={14} />
          </div>
          <span className="text-[15px] font-bold tracking-tight text-slate-900">Boteke</span>
        </div>
        <div className="flex items-center gap-3">
          <LangToggle />
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 select-none">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          <span className="hidden text-sm font-medium text-slate-700 sm:block">{user?.name}</span>
          <button
            onClick={onLogout}
            title={t('Выйти', 'Шығу')}
            className="ml-1 flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </header>
  )
}

// ─── Stat pill ────────────────────────────────────────────────────────────────

function StatPill({ icon: Icon, value, label, color }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white border border-slate-200 px-4 py-3 shadow-sm">
      <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${color}`}>
        <Icon size={16} />
      </div>
      <div>
        <p className="text-xl font-extrabold leading-none text-slate-900">{value}</p>
        <p className="mt-0.5 text-xs text-slate-500">{label}</p>
      </div>
    </div>
  )
}

// ─── Bot card ─────────────────────────────────────────────────────────────────

function BotCard({ bot, index, onOpenLeads, onOpenConnect, onDelete }) {
  const t = useT()
  const av = avatarColor(bot.name)
  const ini = initials(bot.name)
  const [confirm, setConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    try { await onDelete(bot.id) } finally { setDeleting(false) }
  }

  return (
    <div
      className="card-animate flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className={`h-1 shrink-0 ${bot.is_active ? 'bg-emerald-400' : 'bg-slate-200'}`} />
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold" style={{ background: av.bg, color: av.fg }}>{ini}</div>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold text-slate-900">{bot.name}</p>
              <p className="mt-0.5 text-xs text-slate-400">{bot.telegram_username ? `@${bot.telegram_username}` : t('Telegram не привязан', 'Telegram байланыстырылмаған')}</p>
            </div>
          </div>
          <span className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${bot.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${bot.is_active ? 'bg-emerald-500 status-pulse' : 'bg-slate-400'}`} />
            {bot.is_active ? t('Активен', 'Белсенді') : t('Не активен', 'Белсенді емес')}
          </span>
        </div>

        <div className="mb-4 flex items-center gap-5 border-t border-slate-100 pt-4">
          <div>
            <p className="text-2xl font-extrabold leading-none text-slate-900">{bot.leads_count ?? 0}</p>
            <p className="mt-0.5 text-xs text-slate-400">{t('заявок', 'өтінім')}</p>
          </div>
          {bot.created_at && (
            <div>
              <p className="text-sm font-semibold leading-none text-slate-700">{fmtDate(bot.created_at)}</p>
              <p className="mt-0.5 text-xs text-slate-400">{t('создан', 'жасалды')}</p>
            </div>
          )}
        </div>

        <div className="mt-auto space-y-2">
          <Link to={`/bots/${bot.id}/builder`} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">
            <Pencil size={14} /> {t('Редактор', 'Редактор')}
          </Link>

          {confirm ? (
            <div className="space-y-1.5">
              <p className="text-center text-[11px] font-semibold text-red-500">
                {t('Удалить бота? Это нельзя отменить.', 'Ботты жою керек пе? Бұл әрекетті болдырмауға болмайды.')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setConfirm(false)} className="rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">
                  {t('Отмена', 'Бас тарту')}
                </button>
                <button onClick={handleDelete} disabled={deleting} className="rounded-xl bg-red-600 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50">
                  {deleting ? t('Удаляем...', 'Жойылуда...') : t('Да, удалить', 'Иә, жою')}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => onOpenLeads(bot)} className="relative flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">
                <ClipboardList size={13} /> {t('Заявки', 'Өтінімдер')}
                {bot.leads_count > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
                    {bot.leads_count > 99 ? '99+' : bot.leads_count}
                  </span>
                )}
              </button>
              <button onClick={() => onOpenConnect(bot)} className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">
                <Send size={13} /> Telegram
              </button>
              <button onClick={() => setConfirm(true)} className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                <Trash2 size={13} /> {t('Удалить', 'Жою')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Create card ──────────────────────────────────────────────────────────────

function CreateCard({ onClick, index }) {
  const t = useT()
  return (
    <button
      onClick={onClick}
      className="card-animate flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-white transition-all hover:border-blue-400 hover:bg-blue-50/40 group"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400 transition group-hover:bg-blue-100 group-hover:text-blue-600">
        <Plus size={18} />
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-slate-600 transition group-hover:text-blue-700">{t('Создать бота', 'Бот жасау')}</p>
        <p className="mt-0.5 text-xs text-slate-400">{t('Новый Telegram-бот', 'Жаңа Telegram-боты')}</p>
      </div>
    </button>
  )
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonCard({ index }) {
  return (
    <div className="card-animate overflow-hidden rounded-2xl border border-slate-200 bg-white" style={{ animationDelay: `${index * 60}ms` }}>
      <div className="h-1 bg-slate-100" />
      <div className="p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="skeleton h-11 w-11 rounded-xl" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="skeleton h-4 w-3/5 rounded" />
            <div className="skeleton h-3 w-2/5 rounded" />
          </div>
          <div className="skeleton h-6 w-20 rounded-full" />
        </div>
        <div className="skeleton h-px w-full" />
        <div className="flex gap-4">
          <div className="skeleton h-8 w-14 rounded" />
          <div className="skeleton h-8 w-20 rounded" />
        </div>
        <div className="skeleton h-10 w-full rounded-xl" />
        <div className="grid grid-cols-3 gap-2">
          <div className="skeleton h-9 rounded-xl" />
          <div className="skeleton h-9 rounded-xl" />
          <div className="skeleton h-9 rounded-xl" />
        </div>
      </div>
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ onCreate }) {
  const t = useT()
  return (
    <div className="card-animate col-span-full flex flex-col items-center py-20 text-center">
      <img src="/bot-empty.png" alt="" className="mb-6 h-64 w-64 select-none object-contain" draggable={false} />
      <h3 className="text-lg font-bold text-slate-900">{t('Пока нет ботов', 'Әзірге боттар жоқ')}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">
        {t('Создайте первого Telegram-бота, подключите его токен и начните принимать заявки', 'Алғашқы Telegram-ботыңызды жасаңыз, токенін қосыңыз және өтінімдер қабылдай бастаңыз')}
      </p>
      <button onClick={onCreate} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700">
        <Plus size={14} /> {t('Создать бота', 'Бот жасау')}
      </button>
    </div>
  )
}

// ─── Create modal ─────────────────────────────────────────────────────────────

function CreateBotModal({ onClose, onCreated }) {
  const t = useT()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    setError('')
    try {
      onCreated(await createBot({ name: name.trim() }))
    } catch (err) {
      setError(err.response?.data?.detail || t('Ошибка при создании бота', 'Бот жасау кезінде қате'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/30 backdrop-blur-sm" onClick={onClose}>
      <div className="modal-animate w-full overflow-hidden rounded-t-2xl bg-white sm:max-w-[400px] sm:rounded-2xl" style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.14)' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-[15px] font-bold text-slate-900">{t('Новый бот', 'Жаңа бот')}</p>
            <p className="mt-0.5 text-xs text-slate-400">{t('Введите название — остальное настроите в редакторе', 'Атауды енгізіңіз — қалғанын редакторда баптайсыз')}</p>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 text-xl">×</button>
        </div>
        <form onSubmit={submit} className="px-5 py-4 space-y-4">
          {error && <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}
          <div>
            <label className="builder-label">{t('Название бота', 'Бот атауы')}</label>
            <input type="text" autoFocus required placeholder={t('Например: Beauty Studio Bot', 'Мысалы: Beauty Studio Bot')} value={name} onChange={e => setName(e.target.value)} className="input-field mt-2" />
          </div>
          <div className="flex gap-2.5 pt-1">
            <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
              {t('Отмена', 'Бас тарту')}
            </button>
            <button type="submit" disabled={loading || !name.trim()} className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50">
              {loading ? t('Создаём...', 'Жасалуда...') : t('Создать и открыть', 'Жасау және ашу')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const [bots, setBots] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [panel, setPanel] = useState(null) // { type: 'leads'|'connect', bot }

  useEffect(() => {
    getBots().then(setBots).finally(() => setLoading(false))
  }, [])

  const handleLogout  = () => { logout(); navigate('/login') }
  const handleCreated = (bot) => { setShowCreate(false); navigate(`/bots/${bot.id}/builder`) }

  const openPanel = (bot, type) => setPanel({ bot, type })
  const closePanel = () => setPanel(null)

  const handleBotUpdate = (updatedBot) => {
    setBots(prev => prev.map(b => b.id === updatedBot.id ? { ...b, ...updatedBot } : b))
    setPanel(prev => prev ? { ...prev, bot: updatedBot } : null)
  }

  const handleDelete = async (botId) => {
    await deleteBot(botId)
    setBots(prev => prev.filter(b => b.id !== botId))
  }

  const t = useT()
  const activeBots  = bots.filter(b => b.is_active).length
  const totalLeads  = bots.reduce((s, b) => s + (b.leads_count || 0), 0)

  return (
    <div className="min-h-screen bg-[#f7f9fc]">
      <Navbar user={user} onLogout={handleLogout} />

      <main className="mx-auto max-w-7xl px-6 py-8">

        {/* Page header */}
        <div className="mb-8 animate-fade-up" style={{ animationDuration: '0.4s' }}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('Мои боты', 'Менің боттарым')}</h1>
              <p className="mt-1 text-sm text-slate-500">{t('Управляйте ботами, заявками и подключениями', 'Боттарды, өтінімдерді және байланыстарды басқарыңыз')}</p>
            </div>
            <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700">
              <Plus size={15} /> {t('Создать бота', 'Бот жасау')}
            </button>
          </div>

          {!loading && bots.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-3">
              <StatPill icon={Sparkles}   value={bots.length} label={t('ботов', 'бот')}          color="bg-blue-50 text-blue-600" />
              <StatPill icon={Zap}        value={activeBots}  label={t('активных', 'белсенді')}   color="bg-emerald-50 text-emerald-600" />
              <StatPill icon={TrendingUp} value={totalLeads}  label={t('заявок всего', 'өтінімдер')} color="bg-violet-50 text-violet-600" />
            </div>
          )}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SkeletonCard index={0} />
            <SkeletonCard index={1} />
            <SkeletonCard index={2} />
          </div>
        ) : bots.length === 0 ? (
          <div className="grid grid-cols-1">
            <EmptyState onCreate={() => setShowCreate(true)} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {bots.map((bot, i) => (
              <BotCard
                key={bot.id}
                bot={bot}
                index={i}
                onOpenLeads={() => openPanel(bot, 'leads')}
                onOpenConnect={() => openPanel(bot, 'connect')}
                onDelete={handleDelete}
              />
            ))}
            <CreateCard onClick={() => setShowCreate(true)} index={bots.length} />
          </div>
        )}
      </main>

      {/* Panels */}
      {panel?.type === 'leads' && (
        <LeadsModal botId={panel.bot.id} onClose={closePanel} />
      )}
      {panel?.type === 'connect' && (
        <ConnectModal
          botId={panel.bot.id}
          bot={panel.bot}
          setBot={handleBotUpdate}
          onClose={closePanel}
        />
      )}
      {showCreate && (
        <CreateBotModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />
      )}
    </div>
  )
}
