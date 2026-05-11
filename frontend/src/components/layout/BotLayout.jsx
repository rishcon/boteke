import { NavLink, Outlet, useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getBot } from '../../api/bots'

// ─── Icons ───────────────────────────────────────────────────────────────────

function Ico({ size = 16, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

const IcoBack     = (p) => <Ico {...p}><polyline points="15 18 9 12 15 6"/></Ico>
const IcoBuilder  = (p) => <Ico {...p}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></Ico>
const IcoLeads    = (p) => <Ico {...p}><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></Ico>
const IcoConnect  = (p) => <Ico {...p}><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></Ico>
const IcoSettings = (p) => <Ico {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></Ico>

// ─── Avatar helpers ───────────────────────────────────────────────────────────

const PALETTE = [
  '#3b5bdb','#7048e8','#0ca678','#e67700','#c2255c','#1098ad',
]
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
