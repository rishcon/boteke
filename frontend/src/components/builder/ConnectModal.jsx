import { useState } from 'react'
import { Send } from 'lucide-react'
import { BuilderModal } from './BuilderModal'
import { connectBot, disconnectBot, generateAdminCode, getBot } from '../../api/bots'

export function ConnectModal({ botId, bot, setBot, onClose }) {
  const [token, setToken]         = useState('')
  const [connecting, setConnecting] = useState(false)
  const [error, setError]         = useState('')
  const [adminCode, setAdminCode] = useState(null)

  const refreshBot = async () => setBot(await getBot(botId))

  const connect = async () => {
    if (!token.trim()) return
    setConnecting(true)
    setError('')
    try {
      await connectBot(botId, token.trim())
      await refreshBot()
      setToken('')
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось подключить бота. Проверьте токен и webhook URL.')
    } finally {
      setConnecting(false)
    }
  }

  const disconnect = async () => {
    await disconnectBot(botId)
    await refreshBot()
  }

  const makeAdminCode = async () => setAdminCode((await generateAdminCode(botId)).code)

  return (
    <BuilderModal title="Telegram" subtitle="Подключение webhook, токена и уведомлений" icon={Send} onClose={onClose}>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-bold text-slate-950">Статус подключения</p>
          <div className={`mt-4 rounded-2xl border p-4 ${bot?.is_active ? 'border-emerald-100 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
            <p className={`text-sm font-bold ${bot?.is_active ? 'text-emerald-700' : 'text-slate-600'}`}>
              {bot?.is_active ? 'Бот подключен' : 'Бот не подключен'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {bot?.telegram_username ? `@${bot.telegram_username}` : 'Добавьте токен из BotFather'}
            </p>
          </div>
          {bot?.is_active ? (
            <button onClick={disconnect} className="mt-4 w-full rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100">
              Отключить Telegram
            </button>
          ) : (
            <div className="mt-4 space-y-3">
              {error && <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}
              <input className="builder-input font-mono text-xs" value={token} onChange={e => setToken(e.target.value)} placeholder="123456789:ABCdefGHI..." />
              <button onClick={connect} disabled={connecting || !token.trim()} className="builder-publish w-full disabled:opacity-50">
                {connecting ? 'Подключаем...' : 'Подключить'}
              </button>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
          <p className="text-sm font-bold text-slate-950">Уведомления о заявках</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">Сгенерируйте код и отправьте команду в вашего бота, чтобы получать новые заявки в Telegram.</p>
          <button onClick={makeAdminCode} disabled={!bot?.is_active} className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50">
            Получить код привязки
          </button>
          {adminCode && (
            <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-center">
              <p className="text-3xl font-black tracking-widest text-blue-700">{adminCode}</p>
              <p className="mt-2 text-xs text-blue-700">Отправьте <span className="font-mono font-bold">/admin {adminCode}</span> вашему боту</p>
            </div>
          )}
        </div>
      </div>
    </BuilderModal>
  )
}
