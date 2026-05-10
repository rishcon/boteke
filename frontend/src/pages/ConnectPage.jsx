import { useState } from 'react'
import { useParams, useOutletContext } from 'react-router-dom'
import { connectBot, disconnectBot, generateAdminCode } from '../api/bots'

const STEPS = [
  { n: 1, title: 'Откройте @BotFather', desc: 'Перейдите в Telegram и найдите официальный аккаунт @BotFather' },
  { n: 2, title: 'Создайте бота', desc: 'Отправьте команду /newbot и следуйте инструкциям — выберите имя и username бота' },
  { n: 3, title: 'Скопируйте токен', desc: 'BotFather выдаст токен вида 123456789:ABC... — скопируйте его' },
]

export default function ConnectPage() {
  const { id } = useParams()
  const { bot, setBot } = useOutletContext()
  const [token, setToken] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  const [adminCode, setAdminCode] = useState(null)
  const [generatingCode, setGeneratingCode] = useState(false)

  const handleConnect = async () => {
    if (!token.trim()) return
    setConnecting(true); setError('')
    try {
      const updated = await connectBot(id, token.trim())
      setBot(updated)
      setToken('')
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось подключить бота. Проверьте токен.')
    } finally {
      setConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    if (!confirm('Отключить бота? Он перестанет принимать сообщения.')) return
    try {
      const updated = await disconnectBot(id)
      setBot(updated)
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка отключения')
    }
  }

  const handleGenerateCode = async () => {
    setGeneratingCode(true)
    try {
      const data = await generateAdminCode(id)
      setAdminCode(data.code)
    } finally {
      setGeneratingCode(false)
    }
  }

  const isConnected = bot?.is_active

  return (
    <div className="max-w-2xl mx-auto px-8 py-8">
      <h1 className="text-xl font-bold text-slate-900 mb-1">Подключение Telegram</h1>
      <p className="text-slate-500 text-sm mb-8">Подключите токен вашего бота из BotFather</p>

      {/* Status */}
      {isConnected ? (
        <div className="card p-5 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center text-xl">✅</div>
            <div>
              <p className="font-semibold text-slate-900">Бот подключён</p>
              {bot.telegram_username && (
                <a
                  href={`https://t.me/${bot.telegram_username}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-blue-600 hover:underline"
                >
                  @{bot.telegram_username}
                </a>
              )}
            </div>
          </div>
          <button onClick={handleDisconnect} className="text-sm text-red-500 hover:text-red-700 font-medium transition-colors">
            Отключить
          </button>
        </div>
      ) : (
        <>
          {/* How-to steps */}
          <div className="card p-5 mb-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Как получить токен</h3>
            <div className="space-y-4">
              {STEPS.map(step => (
                <div key={step.n} className="flex gap-4">
                  <div className="w-7 h-7 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                    {step.n}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">{step.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Token input */}
          <div className="card p-5 mb-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Вставьте токен бота</h3>
            {error && (
              <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-3 mb-4">{error}</div>
            )}
            <input
              type="text"
              placeholder="123456789:ABCdefGHI..."
              value={token}
              onChange={e => setToken(e.target.value)}
              className="input-field text-sm mb-3 font-mono"
            />
            <button
              onClick={handleConnect}
              disabled={connecting || !token.trim()}
              className="btn-primary w-full py-2.5 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {connecting ? 'Подключаем...' : 'Подключить'}
            </button>
          </div>
        </>
      )}

      {/* Admin notifications */}
      {isConnected && (
        <div className="card p-5">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-xl flex-shrink-0">🔔</div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Уведомления о заявках</h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Получайте уведомления о новых заявках прямо в Telegram. Для этого нужно привязать ваш аккаунт к боту.
              </p>
            </div>
          </div>
          <button
            onClick={handleGenerateCode}
            disabled={generatingCode}
            className="btn-secondary w-full py-2.5 text-sm mb-3 disabled:opacity-60"
          >
            {generatingCode ? 'Генерируем...' : 'Получить код привязки'}
          </button>
          {adminCode && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
              <p className="text-xs text-blue-600 mb-2 font-medium">Ваш одноразовый код:</p>
              <p className="text-2xl font-bold text-blue-700 tracking-widest text-center mb-3">{adminCode}</p>
              <p className="text-xs text-blue-600 text-center leading-relaxed">
                Отправьте <span className="font-mono font-semibold">/admin {adminCode}</span> вашему боту в Telegram
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
