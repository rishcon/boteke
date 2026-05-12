import { useEffect, useState } from 'react'
import { CheckCircle2, Circle, Clock, ClipboardList, X, XCircle } from 'lucide-react'
import { getLead, getLeads, updateLeadStatus } from '../../api/leads'
import { useT } from '../../i18n/useT'

function useLeadStatuses() {
  const t = useT()
  return {
    new:         { label: t('Новая', 'Жаңа'),        icon: Circle,       color: 'bg-blue-50 text-blue-700 border-blue-100',          dot: 'bg-blue-500'    },
    in_progress: { label: t('В работе', 'Жұмыста'),  icon: Clock,        color: 'bg-amber-50 text-amber-700 border-amber-100',        dot: 'bg-amber-500'   },
    completed:   { label: t('Выполнена', 'Орындалды'), icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-700 border-emerald-100', dot: 'bg-emerald-500' },
    cancelled:   { label: t('Отменена', 'Болдырылмады'), icon: XCircle,   color: 'bg-slate-100 text-slate-500 border-slate-200',       dot: 'bg-slate-400'   },
  }
}

function useFilters() {
  const t = useT()
  return [
    { value: '',            label: t('Все', 'Барлығы')           },
    { value: 'new',         label: t('Новые', 'Жаңалар')         },
    { value: 'in_progress', label: t('В работе', 'Жұмыста')      },
    { value: 'completed',   label: t('Выполнены', 'Орындалды')   },
    { value: 'cancelled',   label: t('Отменены', 'Болдырылмады') },
  ]
}


function fmtDate(iso) {
  return new Date(iso).toLocaleString('ru', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function StatusBadge({ status, statuses }) {
  const cfg = statuses[status] || statuses.new
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.color}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  )
}

function EmptyLeads({ t }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <img src="/notebook_boteke.png" alt="" className="mb-4 h-28 w-28 select-none object-contain opacity-40" draggable={false} />
      <p className="text-sm font-semibold text-slate-600">{t('Заявок пока нет', 'Өтінімдер әзірге жоқ')}</p>
      <p className="mt-1 text-xs text-slate-400">{t('Новые заявки появятся здесь после прохождения формы в боте', 'Боттағы форманы толтырғаннан кейін жаңа өтінімдер осында пайда болады')}</p>
    </div>
  )
}

export function LeadsModal({ botId, onClose }) {
  const t = useT()
  const STATUSES = useLeadStatuses()
  const FILTERS = useFilters()
  const [leads, setLeads]         = useState([])
  const [filter, setFilter]       = useState('')
  const [loading, setLoading]     = useState(true)
  const [activeLead, setActive]   = useState(null)
  const [comment, setComment]     = useState('')
  const [saving, setSaving]       = useState(false)

  useEffect(() => {
    setLoading(true)
    getLeads(botId, filter).then(setLeads).finally(() => setLoading(false))
  }, [botId, filter])

  const openLead = async (id) => {
    const lead = await getLead(id)
    setActive(lead)
    setComment('')
  }

  const changeStatus = async (leadId, next) => {
    setSaving(true)
    try {
      await updateLeadStatus(leadId, next, comment)
      setLeads(items => items.map(l => l.id === leadId ? { ...l, status: next } : l))
      setActive(lead => lead?.id === leadId ? { ...lead, status: next } : lead)
      setComment('')
    } finally {
      setSaving(false)
    }
  }

  const newCount = leads.filter(l => l.status === 'new').length

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="builder-modal-panel flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] bg-white shadow-2xl shadow-slate-950/30"
        onClick={e => e.stopPropagation()}
      >
        {/* ── Hero header ──────────────────────────────── */}
        <div className="relative h-[156px] shrink-0 overflow-hidden bg-gradient-to-br from-[#0b1424] via-[#0d2151] to-[#0e1a3a] px-6 pt-5">
          <div className="pointer-events-none absolute -left-10 -top-10 h-52 w-52 rounded-full bg-blue-600/15 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 right-48 h-28 w-28 rounded-full bg-indigo-500/20 blur-2xl" />

          <button
            onClick={onClose}
            className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-xl text-white/40 transition hover:bg-white/10 hover:text-white/80"
          >
            <X size={17} />
          </button>

          <div className="relative z-10 max-w-[62%]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-blue-300">
              <ClipboardList size={9} /> {t('Заявки', 'Өтінімдер')}
            </span>
            <h2 className="mt-2 text-xl font-extrabold leading-tight tracking-tight text-white">
              {t('Заявки от клиентов', 'Клиенттерден өтінімдер')}
            </h2>
            <p className="mt-1 text-[13px] leading-snug text-slate-400">
              {t('Просматривайте обращения, меняйте статусы и оставляйте комментарии', 'Өтінімдерді қараңыз, күйлерін өзгертіңіз және пікірлер қалдырыңыз')}
            </p>
            {newCount > 0 && (
              <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-blue-500/25 px-3 py-1 text-xs font-bold text-blue-200">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                {newCount} {t(newCount === 1 ? 'новая заявка' : newCount < 5 ? 'новых заявки' : 'новых заявок', 'жаңа өтінім')}
              </span>
            )}
          </div>

          <img
            src="/notebook_boteke.png"
            alt=""
            className="pointer-events-none absolute bottom-0 right-5 h-[152px] w-auto select-none drop-shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
          />
        </div>

        {/* ── Filters ──────────────────────────────────── */}
        <div className="shrink-0 border-b border-slate-100 bg-white px-5 py-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => { setFilter(f.value); setActive(null) }}
                className={`rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all ${
                  filter === f.value
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
                {f.value === 'new' && newCount > 0 && (
                  <span className="ml-1.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">
                    {newCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Content ──────────────────────────────────── */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Table */}
          <div className={`flex flex-col overflow-hidden transition-all duration-300 ${activeLead ? 'w-[55%] border-r border-slate-100' : 'w-full'}`}>
            {loading ? (
              <div className="flex flex-1 items-center justify-center">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
              </div>
            ) : leads.length === 0 ? (
              <EmptyLeads t={t} />
            ) : (
              <div className="flex-1 overflow-y-auto">
                <table className="w-full">
                  <thead className="sticky top-0 bg-slate-50/95 backdrop-blur-sm">
                    <tr className="border-b border-slate-100 text-left text-[11px] font-bold uppercase tracking-widest text-slate-400">
                      <th className="px-5 py-3">{t('Дата', 'Күн')}</th>
                      <th className="px-5 py-3">{t('Клиент', 'Клиент')}</th>
                      <th className="px-5 py-3">{t('Статус', 'Күй')}</th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leads.map(lead => (
                      <tr
                        key={lead.id}
                        onClick={() => openLead(lead.id)}
                        className={`cursor-pointer transition hover:bg-slate-50 ${activeLead?.id === lead.id ? 'bg-blue-50/60' : ''}`}
                      >
                        <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {fmtDate(lead.created_at)}
                        </td>
                        <td className="px-5 py-3">
                          <p className="text-sm font-semibold text-slate-900">
                            {lead.telegram_first_name || 'Без имени'}
                          </p>
                          {lead.telegram_username && (
                            <p className="text-[11px] text-slate-400">@{lead.telegram_username}</p>
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={lead.status} statuses={STATUSES} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span className="text-xs font-semibold text-blue-600">{t('Открыть', 'Ашу')} →</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Detail panel */}
          {activeLead && (
            <div className="flex w-[45%] flex-col overflow-hidden">
              {/* Detail header */}
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50/60 px-5 py-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {t('Заявка', 'Өтінім')} #{activeLead.id}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{fmtDate(activeLead.created_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={activeLead.status} statuses={STATUSES} />
                  <button
                    onClick={() => setActive(null)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200 hover:text-slate-600"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Answers */}
              <div className="flex-1 space-y-2 overflow-y-auto p-5">
                {activeLead.telegram_first_name && (
                  <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{t('Клиент', 'Клиент')}</span>
                    <span className="ml-auto text-sm font-semibold text-slate-800">
                      {activeLead.telegram_first_name}
                      {activeLead.telegram_username && (
                        <span className="ml-1 text-slate-400">@{activeLead.telegram_username}</span>
                      )}
                    </span>
                  </div>
                )}
                {(activeLead.answers || []).map((a, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-white p-3">
                    <p className="text-[11px] font-semibold text-slate-400">{a.question}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{a.answer}</p>
                  </div>
                ))}
              </div>

              {/* Status change */}
              <div className="shrink-0 border-t border-slate-100 bg-white p-4 space-y-3">
                <textarea
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  rows={2}
                  className="builder-input resize-none text-sm"
                  placeholder={t('Комментарий к смене статуса (необязательно)...', 'Күй өзгертуіне пікір (міндетті емес)...')}
                />
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(STATUSES).map(([key, cfg]) => {
                    const Icon = cfg.icon
                    const isActive = activeLead.status === key
                    return (
                      <button
                        key={key}
                        onClick={() => changeStatus(activeLead.id, key)}
                        disabled={saving}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                          isActive ? cfg.color : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <Icon size={12} />
                        {cfg.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
