import { X } from 'lucide-react'

export function BuilderModal({ title, subtitle, icon: Icon, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/28 p-6 backdrop-blur-sm">
      <div className={`builder-modal-panel flex max-h-[86vh] w-full flex-col overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Icon size={19} />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-950">{title}</h2>
              <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-50 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  )
}
