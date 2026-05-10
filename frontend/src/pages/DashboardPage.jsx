import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getBots, createBot } from '../api/bots'
import useAuthStore from '../store/authStore'

function EmptyState({ onCreate }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center text-4xl mb-6">🤖</div>
      <h3 className="text-xl font-semibold text-slate-900 mb-2">Нет ботов</h3>
      <p className="text-slate-500 text-sm mb-8 max-w-xs">
        Создайте первого Telegram-бота и начните получать заявки от клиентов
      </p>
      <button onClick={onCreate} className="btn-primary px-6 py-2.5">
        + Создать первого бота
      </button>
    </div>
  )
}

function BotCard({ bot }) {
  return (
    <Link
      to={`/bots/${bot.id}/builder`}
      className="card p-5 hover:shadow-md hover:border-slate-200 transition-all group block"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="w-11 h-11 bg-blue-50 rounded-2xl flex items-center justify-center text-2xl group-hover:bg-blue-100 transition-colors">
          🤖
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${bot.is_active ? 'bg-green-400' : 'bg-slate-300'}`} />
          <span className={`text-xs font-medium ${bot.is_active ? 'text-green-600' : 'text-slate-400'}`}>
            {bot.is_active ? 'Активен' : 'Не подключён'}
          </span>
        </div>
      </div>
      <h3 className="font-semibold text-slate-900 mb-1 group-hover:text-blue-700 transition-colors">{bot.name}</h3>
      {bot.telegram_username && (
        <p className="text-xs text-slate-400 mb-3">@{bot.telegram_username}</p>
      )}
      <div className="flex items-center gap-4 pt-3 border-t border-slate-50">
        <div className="text-center">
          <p className="text-sm font-semibold text-slate-900">{bot.leads_count ?? 0}</p>
          <p className="text-xs text-slate-400">Заявок</p>
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold text-slate-900">{bot.buttons_count ?? 0}</p>
          <p className="text-xs text-slate-400">Кнопок</p>
        </div>
      </div>
    </Link>
  )
}

function CreateBotModal({ onClose, onCreated }) {
  const [name, setName] = useState('')
  const [greeting, setGreeting] = useState('Добро пожаловать! Выберите нужный раздел:')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const bot = await createBot({ name, greeting_text: greeting })
      onCreated(bot)
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка создания бота')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-semibold text-slate-900">Новый бот</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none">×</button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-3 mb-4">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Название бота</label>
            <input
              type="text"
              placeholder="Например: Beauty Studio Bot"
              value={name}
              onChange={e => setName(e.target.value)}
              required
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Приветственное сообщение</label>
            <textarea
              placeholder="Текст, который увидит пользователь при старте"
              value={greeting}
              onChange={e => setGreeting(e.target.value)}
              rows={3}
              className="input-field resize-none"
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 py-2.5">Отмена</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 py-2.5 disabled:opacity-60">
              {loading ? 'Создаём...' : 'Создать бота'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  const [bots, setBots] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)

  useEffect(() => {
    getBots().then(setBots).finally(() => setLoading(false))
  }, [])

  const handleCreated = (bot) => {
    setShowCreate(false)
    navigate(`/bots/${bot.id}/builder`)
  }

  return (
    <div className="min-h-full">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-8 py-6">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {user?.name ? `Привет, ${user.name}! 👋` : 'Мои боты'}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">Управляйте своими Telegram-ботами</p>
          </div>
          <button onClick={() => setShowCreate(true)} className="btn-primary gap-2">
            + Создать бота
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-8 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : bots.length === 0 ? (
          <EmptyState onCreate={() => setShowCreate(true)} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {bots.map(bot => <BotCard key={bot.id} bot={bot} />)}
            <button
              onClick={() => setShowCreate(true)}
              className="border-2 border-dashed border-slate-200 rounded-2xl p-5 flex flex-col items-center justify-center gap-2 text-slate-400 hover:border-blue-300 hover:text-blue-500 transition-colors h-48"
            >
              <span className="text-3xl">+</span>
              <span className="text-sm font-medium">Создать бота</span>
            </button>
          </div>
        )}
      </div>

      {showCreate && <CreateBotModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />}
    </div>
  )
}
