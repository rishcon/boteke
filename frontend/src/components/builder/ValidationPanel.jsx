import { X } from 'lucide-react'
import { useT } from '../../i18n/useT'

export function ValidationPanel({ publishErrors, validationErrors, onClearPublishErrors }) {
  const t = useT()
  const errors = publishErrors.length ? publishErrors : validationErrors
  if (!errors.length) return null

  return (
    <div className="builder-validation absolute left-5 top-5 z-20 max-w-md rounded-2xl border border-amber-200 bg-white/95 p-4 shadow-xl backdrop-blur">
      <div className="mb-2 flex items-center justify-between gap-4">
        <p className="text-sm font-bold text-slate-900">{t('Проверка сценария', 'Сценарийді тексеру')}</p>
        <button onClick={onClearPublishErrors} className="text-slate-400 hover:text-slate-600"><X size={16} /></button>
      </div>
      <ul className="space-y-1 text-xs leading-relaxed text-slate-600">
        {errors.slice(0, 6).map(error => <li key={error}>• {error}</li>)}
      </ul>
    </div>
  )
}
