import { NavLink, Outlet, useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getBot } from '../../api/bots'

const NAV = (id) => [
  { to: `/bots/${id}/builder`, icon: '⚙️', label: 'Конструктор' },
  { to: `/bots/${id}/leads`,   icon: '📋', label: 'Заявки' },
  { to: `/bots/${id}/connect`, icon: '✈️', label: 'Telegram' },
  { to: `/bots/${id}/settings`,icon: '⚙', label: 'Настройки' },
]

export default function BotLayout() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [bot, setBot] = useState(null)

  useEffect(() => {
    getBot(id).then(setBot).catch(() => navigate('/dashboard'))
  }, [id])

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 bg-white border-r border-slate-100 flex flex-col flex-shrink-0">
        {/* Back + bot name */}
        <div className="px-4 py-5 border-b border-slate-100">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-700 transition-colors mb-3"
          >
            ← Все боты
          </button>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center text-xl">🤖</div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{bot?.name || '...'}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`w-1.5 h-1.5 rounded-full ${bot?.is_active ? 'bg-green-400' : 'bg-slate-300'}`} />
                <span className="text-xs text-slate-400">{bot?.is_active ? 'Активен' : 'Не подключён'}</span>
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-0.5">
          {NAV(id).map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Content */}
      <main className="flex-1 overflow-auto">
        <Outlet context={{ bot, setBot }} />
      </main>
    </div>
  )
}
