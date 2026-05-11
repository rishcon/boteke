import {
  ChevronDown, ClipboardList, Hand, Home, PanelLeft,
  Rocket, Send, Settings, Smartphone, Undo2, Redo2,
} from 'lucide-react'

const TOP_NAV = [
  { label: 'Редактор', icon: PanelLeft, key: null },
  { label: 'Заявки', icon: ClipboardList, key: 'leads' },
  { label: 'Telegram', icon: Send, key: 'connect' },
  { label: 'Настройки', icon: Settings, key: 'settings' },
]

function saveStateLabel(saveState) {
  if (saveState === 'saving') return 'Черновик сохраняется'
  if (saveState === 'error') return 'Ошибка сохранения'
  return 'Черновик сохранён'
}

export function BuilderTopbar({
  bot,
  activeModal,
  saveState,
  publishedAt,
  historyLength,
  futureLength,
  emulatorOpen,
  onTogglePalette,
  onOpenModal,
  onDashboard,
  onUndo,
  onRedo,
  onFitView,
  onPublish,
  onToggleEmulator,
}) {
  return (
    <div className="relative z-40 flex h-[68px] shrink-0 items-center justify-between border-b border-slate-200 bg-white/92 px-5 shadow-sm backdrop-blur-xl">
      <div className="flex items-center gap-4">
        <button onClick={onTogglePalette} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50">
          <PanelLeft size={17} />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold text-slate-950">{bot?.name || 'Мой бот'}</h1>
            <ChevronDown size={14} className="text-slate-400" />
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${saveState === 'error' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {saveStateLabel(saveState)}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {publishedAt ? `Опубликовано: ${new Date(publishedAt).toLocaleString('ru')}` : 'Сценарий еще не опубликован'}
          </p>
        </div>
        <div className="ml-2 hidden items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 xl:flex">
          {TOP_NAV.map(item => {
            const Icon = item.icon
            const active = item.key === null ? !activeModal : activeModal === item.key
            return (
              <button key={item.label} onClick={() => onOpenModal(item.key)} className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-all duration-200 ${active ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:bg-white hover:text-slate-800 hover:shadow-sm'}`}>
                <Icon size={15} /> {item.label}
              </button>
            )
          })}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={onDashboard} className="builder-top-btn"><Home size={15} /> Все боты</button>
        <button onClick={onUndo} disabled={!historyLength} className="builder-icon-btn"><Undo2 size={16} /></button>
        <button onClick={onRedo} disabled={!futureLength} className="builder-icon-btn"><Redo2 size={16} /></button>
        <button onClick={onFitView} className="builder-top-btn"><Hand size={15} /> В центр</button>
        <button
          onClick={onToggleEmulator}
          className={`builder-top-btn ${emulatorOpen ? 'bg-violet-50 text-violet-600 border-violet-200' : ''}`}
        >
          <Smartphone size={15} /> Симулятор
        </button>
        <button onClick={onPublish} className="builder-publish"><Rocket size={15} /> Опубликовать</button>
      </div>
    </div>
  )
}
