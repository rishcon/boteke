import { useEffect, useState } from 'react'
import {
  Check, Hand, Home, PanelLeft, Rocket, Smartphone, Trash2, Undo2, Redo2, Sparkles, Workflow, X,
} from 'lucide-react'
import { useT } from '../../i18n/useT'
import { LangToggle } from '../ui/LangToggle'

function saveStateLabel(saveState, t) {
  if (saveState === 'saving') return t('Сохраняется...', 'Сақталуда...')
  if (saveState === 'error') return t('Ошибка сохранения', 'Сақтау қатесі')
  return t('Сохранено', 'Сақталды')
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
  onDashboard,
  onUndo,
  onRedo,
  onFitView,
  onAutoLayout,
  onClear,
  onPublish,
  onToggleEmulator,
  onOpenAI,
}) {
  const t = useT()
  const [clearConfirm, setClearConfirm] = useState(false)

  useEffect(() => {
    if (!clearConfirm) return
    const id = setTimeout(() => setClearConfirm(false), 3000)
    return () => clearTimeout(id)
  }, [clearConfirm])

  return (
    <div className="relative z-40 flex h-[68px] shrink-0 items-center justify-between border-b border-slate-200 bg-white/92 px-5 shadow-sm backdrop-blur-xl">
      <div className="flex items-center gap-4">
        <button onClick={onTogglePalette} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50">
          <PanelLeft size={17} />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold text-slate-950">{bot?.name || t('Мой бот', 'Менің ботым')}</h1>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${saveState === 'error' ? 'bg-red-50 text-red-600' : saveState === 'saving' ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {saveStateLabel(saveState, t)}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {publishedAt ? `${t('Опубликовано', 'Жарияланды')}: ${new Date(publishedAt).toLocaleString('ru')}` : t('Сценарий ещё не опубликован', 'Сценарий әлі жарияланбаған')}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <LangToggle />
        <button onClick={onDashboard} className="builder-top-btn"><Home size={15} /> {t('Все боты', 'Барлық боттар')}</button>
        <button onClick={onUndo} disabled={!historyLength} className="builder-icon-btn"><Undo2 size={16} /></button>
        <button onClick={onRedo} disabled={!futureLength} className="builder-icon-btn"><Redo2 size={16} /></button>
        <button onClick={onFitView} className="builder-icon-btn" title={t('В центр', 'Ортаға')}><Hand size={16} /></button>

        {/* Auto-layout */}
        <button
          onClick={onAutoLayout}
          className="builder-icon-btn"
          title={t('Упорядочить блоки', 'Блоктарды реттеу')}
        >
          <Workflow size={16} />
        </button>

        {/* Clear canvas with inline confirmation */}
        {clearConfirm ? (
          <div className="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5">
            <span className="mr-1 text-[11px] font-semibold text-red-700">{t('Очистить?', 'Тазалау?')}</span>
            <button
              onClick={() => { onClear(); setClearConfirm(false) }}
              className="flex h-6 w-6 items-center justify-center rounded-lg bg-red-500 text-white hover:bg-red-600"
            >
              <Check size={11} />
            </button>
            <button
              onClick={() => setClearConfirm(false)}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-red-400 hover:bg-red-100"
            >
              <X size={11} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setClearConfirm(true)}
            className="builder-icon-btn text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-500"
            title={t('Очистить холст', 'Кенепті тазалау')}
          >
            <Trash2 size={16} />
          </button>
        )}

        <button onClick={onToggleEmulator} className={`builder-top-btn ${emulatorOpen ? 'bg-violet-50 text-violet-600 border-violet-200' : ''}`}>
          <Smartphone size={15} /> {t('Симулятор', 'Симулятор')}
        </button>
        <button onClick={onOpenAI} className={`builder-top-btn ${activeModal === 'ai' ? 'bg-blue-50 text-blue-600 border-blue-200' : ''}`}>
          <Sparkles size={15} /> {t('AI-сборщик', 'AI-жинақтаушы')}
        </button>
        <button onClick={onPublish} className="builder-publish"><Rocket size={15} /> {t('Опубликовать', 'Жариялау')}</button>
      </div>
    </div>
  )
}
