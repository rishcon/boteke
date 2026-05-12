import { useState } from 'react'
import { CheckCircle2, Copy, Send, Sparkles, X, XCircle } from 'lucide-react'
import { connectBot, disconnectBot, generateAdminCode, getBot } from '../../api/bots'
import { useT } from '../../i18n/useT'

function useSteps() {
  const t = useT()
  return [
    { num: '1', text: t('Откройте', 'Ашыңыз'), link: 'https://t.me/BotFather', linkText: '@BotFather', after: t(' в Telegram', ' Telegram-да') },
    { num: '2', text: t('Отправьте команду', 'Команданы жіберіңіз'), code: '/newbot', after: t(' и следуйте инструкциям', ' және нұсқауларды орындаңыз') },
    { num: '3', text: t('Скопируйте токен и вставьте его ниже', 'Токенді көшіріп төменге қойыңыз') },
  ]
}

function useCopy(value) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }
  return [copied, copy]
}

export function ConnectModal({ botId, bot, setBot, onClose }) {
  const t = useT()
  const STEPS = useSteps()
  const [token, setToken]           = useState('')
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconn] = useState(false)
  const [error, setError]           = useState('')
  const [adminCode, setAdminCode]   = useState(null)
  const [adminCopied, copyAdmin]    = useCopy(adminCode ? `/admin ${adminCode}` : '')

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
      setError(err.response?.data?.detail || t('Не удалось подключить. Проверьте токен и APP_URL в .env.', 'Қосу сәтсіз болды. Токен мен APP_URL-ді тексеріңіз.'))
    } finally {
      setConnecting(false)
    }
  }

  const disconnect = async () => {
    setDisconn(true)
    try {
      await disconnectBot(botId)
      await refreshBot()
      setAdminCode(null)
    } finally {
      setDisconn(false)
    }
  }

  const makeAdminCode = async () => setAdminCode((await generateAdminCode(botId)).code)

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="builder-modal-panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] bg-white shadow-2xl shadow-slate-950/30"
        onClick={e => e.stopPropagation()}
      >
        {/* ── Hero header ──────────────────────────────── */}
        <div className="relative h-[164px] shrink-0 overflow-hidden bg-gradient-to-br from-[#0b1424] via-[#0c1e4e] to-[#13103c] px-6 pt-5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-52 w-52 rounded-full bg-blue-500/20 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-24 h-28 w-28 rounded-full bg-indigo-600/20 blur-2xl" />

          <button
            onClick={onClose}
            className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-xl text-white/40 transition hover:bg-white/10 hover:text-white/80"
          >
            <X size={17} />
          </button>

          <div className="relative z-10 max-w-[58%]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-blue-300">
              <Send size={9} /> Telegram
            </span>
            <h2 className="mt-2 text-xl font-extrabold leading-tight tracking-tight text-white">
              {t('Подключение бота', 'Ботты қосу')}
            </h2>
            <p className="mt-1 text-[13px] leading-snug text-slate-400">
              {t('Привяжите Telegram-бота через BotFather и начните принимать заявки', 'BotFather арқылы Telegram-ботты байланыстырыңыз және өтінімдер қабылдай бастаңыз')}
            </p>
          </div>

          <img
            src="/botfather.png"
            alt="BotFather"
            className="pointer-events-none absolute bottom-0 right-4 h-[156px] w-auto select-none drop-shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
          />
        </div>

        {/* ── Status bar ───────────────────────────────── */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-6 py-3">
          <div className="flex items-center gap-2.5">
            {bot?.is_active
              ? <CheckCircle2 size={16} className="text-emerald-500" />
              : <XCircle size={16} className="text-slate-400" />
            }
            <span className={`text-sm font-semibold ${bot?.is_active ? 'text-emerald-700' : 'text-slate-600'}`}>
              {bot?.is_active
                ? `${t('Подключён', 'Қосылды')}${bot.telegram_username ? ` как @${bot.telegram_username}` : ''}`
                : t('Бот не подключён', 'Бот қосылмаған')
              }
            </span>
          </div>
          {bot?.is_active && (
            <button
              onClick={disconnect}
              disabled={disconnecting}
              className="rounded-xl border border-red-100 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
            >
              {disconnecting ? t('Отключаем...', 'Ажыратылуда...') : t('Отключить', 'Ажырату')}
            </button>
          )}
        </div>

        {/* ── Body ─────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid gap-5 md:grid-cols-2">

            {/* Left — connect */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  {t('Как получить токен', 'Токенді қалай алуға болады')}
                </p>
                <ol className="space-y-3">
                  {STEPS.map(step => (
                    <li key={step.num} className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-extrabold text-white">
                        {step.num}
                      </span>
                      <p className="text-sm text-slate-700 leading-snug mt-0.5">
                        {step.text}
                        {step.link && (
                          <a href={step.link} target="_blank" rel="noreferrer" className="ml-1 font-semibold text-blue-600 hover:underline">
                            {step.linkText}
                          </a>
                        )}
                        {step.code && (
                          <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                            {step.code}
                          </code>
                        )}
                        {step.after}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>

              {!bot?.is_active && (
                <div className="space-y-3">
                  {error && (
                    <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                      {error}
                    </div>
                  )}
                  <input
                    className="builder-input font-mono text-xs"
                    value={token}
                    onChange={e => setToken(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && connect()}
                    placeholder="123456789:ABCdefGHIjklmno..."
                  />
                  <button
                    onClick={connect}
                    disabled={connecting || !token.trim()}
                    className="builder-publish w-full disabled:opacity-50"
                  >
                    <Send size={14} />
                    {connecting ? t('Подключаем...', 'Қосылуда...') : t('Подключить бота', 'Ботты қосу')}
                  </button>
                </div>
              )}
            </div>

            {/* Right — notifications */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Sparkles size={14} />
                </div>
                <p className="text-sm font-bold text-slate-900">{t('Уведомления о заявках', 'Өтінімдер туралы хабарламалар')}</p>
              </div>
              <p className="text-sm leading-relaxed text-slate-500 mb-4">
                {t('Сгенерируйте код и отправьте команду боту, чтобы получать новые заявки прямо в Telegram.', 'Код жасаңыз және ботқа команда жіберіңіз, жаңа өтінімдерді тікелей Telegram-ға алу үшін.')}
              </p>

              <button
                onClick={makeAdminCode}
                disabled={!bot?.is_active}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('Сгенерировать код привязки', 'Байланыс кодын жасау')}
              </button>

              {adminCode && (
                <div className="mt-4 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50">
                  <div className="px-4 pt-4 pb-2 text-center">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-blue-400 mb-2">
                      {t('Ваш код', 'Сіздің кодыңыз')}
                    </p>
                    <p className="text-4xl font-black tracking-[0.2em] text-blue-700">
                      {adminCode}
                    </p>
                  </div>
                  <div className="mx-4 mb-4 mt-3 flex items-center justify-between rounded-xl bg-white/80 px-3 py-2">
                    <code className="text-xs font-mono font-bold text-slate-700">
                      /admin {adminCode}
                    </code>
                    <button
                      onClick={copyAdmin}
                      className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-blue-700"
                    >
                      <Copy size={11} />
                      {adminCopied ? t('Скопировано!', 'Көшірілді!') : t('Копировать', 'Көшіру')}
                    </button>
                  </div>
                  <p className="px-4 pb-4 text-center text-[11px] leading-relaxed text-blue-500">
                    {t('Отправьте эту команду вашему боту в Telegram', 'Бұл команданы Telegram-дағы ботыңызға жіберіңіз')}
                  </p>
                </div>
              )}

              {!adminCode && (
                <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center">
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {t('После привязки вы будете получать уведомления о каждой новой заявке', 'Байланыстырғаннан кейін әр жаңа өтінім туралы хабарлама аласыз')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
