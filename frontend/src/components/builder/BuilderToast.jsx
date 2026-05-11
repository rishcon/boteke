import { Check, X } from 'lucide-react'

export function BuilderToast({ notice, onClose }) {
  if (!notice) return null

  return (
    <div className="builder-toast fixed right-5 top-20 z-50 w-[360px] rounded-2xl border bg-white p-4 shadow-2xl shadow-slate-900/12">
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${notice.type === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
          {notice.type === 'success' ? <Check size={18} /> : <X size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900">{notice.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{notice.text}</p>
        </div>
        <button onClick={onClose} className="text-slate-300 transition hover:text-slate-500"><X size={16} /></button>
      </div>
    </div>
  )
}
