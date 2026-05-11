import { NavLink, Outlet, useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getBot } from '../../api/bots'
import { IcoBack, IcoBuilder, IcoLeads, IcoConnect, IcoSettings } from '../ui/Icon'

// ─── Avatar helpers ───────────────────────────────────────────────────────────

const PALETTE = ['#3b5bdb', '#7048e8', '#0ca678', '#e67700', '#c2255c', '#1098ad']

function avatarBg(name) {
  const safeName = String(name || 'Boteke')
  let h = 0
  for (let i = 0; i < safeName.length; i++) h = safeName.charCodeAt(i) + ((h << 5) - h)
  return PALETTE[Math.abs(h) % PALETTE.length]
}

function initials(name) {
  return String(name || 'B').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

// ─── Nav config ───────────────────────────────────────────────────────────────

const NAV = (id) => [
  { to: `/bots/${id}/builder`,  Icon: IcoBuilder,  label: 'Конструктор' },
  { to: `/bots/${id}/leads`,    Icon: IcoLeads,    label: 'Заявки'      },
  { to: `/bots/${id}/connect`,  Icon: IcoConnect,  label: 'Telegram'    },
  { to: `/bots/${id}/settings`, Icon: IcoSettings, label: 'Настройки'   },
]

// ─── Layout ───────────────────────────────────────────────────────────────────

export default function BotLayout() {
  const { id }   = useParams()
  const navigate = useNavigate()
  const [bot, setBot] = useState(null)

  useEffect(() => {
    getBot(id).then(setBot).catch(() => navigate('/dashboard'))
  }, [id])

  const bg  = avatarBg(bot?.name)
  const ini = initials(bot?.name)

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#f1f3f5' }}>

      {/* ── Dark sidebar ─────────────────────────────────── */}
      <aside
        className="w-56 flex flex-col flex-shrink-0"
        style={{ background: '#111827', borderRight: '1px solid rgba(255,255,255,0.05)' }}
      >
        {/* Back */}
        <div className="px-4 pt-4 pb-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 text-xs font-medium rounded-md px-2 py-1.5 -ml-2 transition-colors"
            style={{ color: '#6b7280' }}
            onMouseEnter={e => e.currentTarget.style.color = '#d1d5db'}
            onMouseLeave={e => e.currentTarget.style.color = '#6b7280'}
          >
            <IcoBack size={12} />
            Все боты
          </button>
        </div>

        {/* Bot info */}
        <div className="px-4 py-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[11px] font-bold text-white flex-shrink-0 select-none"
              style={{ background: bg }}
            >
              {ini}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate leading-tight" style={{ color: '#f3f4f6' }}>
                {bot?.name || '—'}
              </p>
              <div className="flex items-center gap-1.5 mt-1">
                <span
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ background: bot?.is_active ? '#4ade80' : '#374151' }}
                />
                <span className="text-[11px]" style={{ color: '#6b7280' }}>
                  {bot?.is_active ? 'Активен' : 'Не подключён'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 space-y-0.5">
          {NAV(id).map(({ to, Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className="dark-nav-item flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium"
              style={({ isActive }) => ({
                background : isActive ? 'rgba(59,130,246,0.14)' : undefined,
                color      : isActive ? '#93c5fd' : '#9ca3af',
              })}
            >
              <Icon size={15} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Version tag */}
        <div className="px-5 py-4">
          <span className="text-[10px] font-medium" style={{ color: '#374151' }}>Boteke v1.0</span>
        </div>
      </aside>

      {/* ── Content ──────────────────────────────────────── */}
      <main className="flex-1 min-h-0 overflow-auto flex flex-col">
        <Outlet context={{ bot, setBot }} />
      </main>
    </div>
  )
}
