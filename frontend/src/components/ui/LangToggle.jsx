import useLangStore from '../../store/langStore'

export function LangToggle({ className = '' }) {
  const { lang, setLang } = useLangStore()
  return (
    <div className={`flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 ${className}`}>
      {[['ru', 'RU'], ['kz', 'KZ']].map(([l, label]) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
            lang === l
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
