import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react'
import { NODE_META, PALETTE } from './constants'
import { useT } from '../../i18n/useT'
import { useAllNodeMeta } from '../../i18n/useNodeMeta'

function PaletteItem({ type, meta, onAdd }) {
  const Icon = meta.icon
  return (
    <button
      draggable
      onDragStart={e => { e.dataTransfer.setData('application/reactflow', type); e.dataTransfer.effectAllowed = 'move' }}
      onClick={() => onAdd(type)}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: meta.bg, color: meta.accent }}>
        <Icon size={16} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight text-slate-900">{meta.label}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{meta.hint}</span>
      </span>
    </button>
  )
}

function PresetCard({ title, desc, onClick }) {
  return (
    <button onClick={onClick} className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-200 hover:shadow-md">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        <Sparkles size={17} />
      </div>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{desc}</p>
    </button>
  )
}

export function PalettePanel({ open, onClose, tab, onTabChange, onAddNode, onApplyPreset }) {
  const t = useT()
  const nodeMeta = useAllNodeMeta()

  const groups = [
    { key: 'Базовые',  label: t('Базовые', 'Негізгі')   },
    { key: 'Контент',  label: t('Контент', 'Мазмұн')    },
    { key: 'Логика',   label: t('Логика', 'Логика')     },
  ]

  return (
    <>
      <button
        onClick={onClose}
        className={`builder-drawer-tab ${open ? 'translate-x-[334px]' : 'translate-x-0'}`}
        title={open ? t('Скрыть блоки', 'Блоктарды жасыру') : t('Открыть блоки', 'Блоктарды ашу')}
      >
        {open ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold uppercase tracking-[0.18em]">{t('Блоки', 'Блоктар')}</span>
      </button>

      <aside className={`absolute bottom-5 left-5 top-5 z-30 flex w-[324px] shrink-0 flex-col overflow-hidden rounded-[26px] border border-slate-200 bg-white/96 shadow-2xl shadow-slate-900/15 backdrop-blur-xl transition-all duration-300 ease-out ${open ? 'translate-x-0 opacity-100' : '-translate-x-[360px] opacity-0 pointer-events-none'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-slate-950">{t('Блоки и шаблоны', 'Блоктар мен үлгілер')}</p>
            <p className="text-xs text-slate-400">{t('Добавляйте элементы на холст', 'Кенепке элементтер қосыңыз')}</p>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 border-b border-slate-100 px-4 pt-3">
          {[['elements', t('Элементы', 'Элементтер')], ['templates', t('Шаблоны', 'Үлгілер')]].map(([key, label]) => (
            <button key={key} onClick={() => onTabChange(key)} className={`rounded-t-xl border-b-2 py-3 text-sm font-semibold transition ${tab === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'elements' ? (
            <div className="space-y-5">
              {groups.map(group => (
                <div key={group.key}>
                  <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-400">{group.label}</p>
                  <div className="space-y-2">
                    {PALETTE.filter(item => item.group === group.key).map(item => (
                      <PaletteItem key={item.type} type={item.type} meta={nodeMeta[item.type] || NODE_META[item.type]} onAdd={onAddNode} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <PresetCard
                title={t('Заявка + контакты', 'Өтінім + контактілер')}
                desc={t('Приветствие, меню, заявка, контакты и финал.', 'Сәлем, мәзір, өтінім, контактілер және соңы.')}
                onClick={() => onApplyPreset('lead')}
              />
              <PresetCard
                title={t('Каталог услуг', 'Қызмет каталогы')}
                desc={t('Меню с карточками услуг и записью.', 'Қызмет карточкалары бар мәзір және жазылу.')}
                onClick={() => onApplyPreset('catalog')}
              />
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
