import { useEffect, useState } from 'react'
import { ClipboardList } from 'lucide-react'
import { BuilderModal } from './BuilderModal'
import { getLead, getLeads, updateLeadStatus } from '../../api/leads'

const LEAD_STATUSES = {
  new:         { label: 'Новая',     className: 'bg-blue-50 text-blue-700 border-blue-100'     },
  in_progress: { label: 'В работе',  className: 'bg-amber-50 text-amber-700 border-amber-100'   },
  completed:   { label: 'Выполнена', className: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
  cancelled:   { label: 'Отменена',  className: 'bg-slate-50 text-slate-500 border-slate-100'   },
}

const FILTERS = [['', 'Все'], ['new', 'Новые'], ['in_progress', 'В работе'], ['completed', 'Выполнены'], ['cancelled', 'Отменены']]

export function LeadsModal({ botId, onClose }) {
  const [leads, setLeads]           = useState([])
  const [statusFilter, setFilter]   = useState('')
  const [loading, setLoading]       = useState(true)
  const [activeLead, setActiveLead] = useState(null)
  const [comment, setComment]       = useState('')

  useEffect(() => {
    setLoading(true)
    getLeads(botId, statusFilter).then(setLeads).finally(() => setLoading(false))
  }, [botId, statusFilter])

  const openLead = async (id) => setActiveLead(await getLead(id))

  const changeStatus = async (leadId, next) => {
    await updateLeadStatus(leadId, next, comment)
    setLeads(items => items.map(item => item.id === leadId ? { ...item, status: next } : item))
    setActiveLead(lead => lead?.id === leadId ? { ...lead, status: next } : lead)
  }

  return (
    <BuilderModal title="Заявки" subtitle="Все обращения из Telegram-бота" icon={ClipboardList} onClose={onClose} wide>
      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <button key={value} onClick={() => setFilter(value)} className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${statusFilter === value ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-14"><div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" /></div>
      ) : leads.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 py-14 text-center">
          <p className="text-sm font-semibold text-slate-700">Заявок пока нет</p>
          <p className="mt-1 text-sm text-slate-400">Новые заявки появятся здесь после прохождения формы в боте.</p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1fr_380px]">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
            <table className="w-full">
              <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-3">Дата</th>
                  <th className="px-4 py-3">Клиент</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map(lead => {
                  const cfg = LEAD_STATUSES[lead.status] || LEAD_STATUSES.new
                  return (
                    <tr key={lead.id} className="transition hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm text-slate-500">{new Date(lead.created_at).toLocaleString('ru')}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-slate-900">
                        {lead.telegram_name || lead.telegram_first_name || 'Без имени'}
                        <p className="text-xs font-normal text-slate-400">{lead.telegram_username ? `@${lead.telegram_username}` : 'username не указан'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${cfg.className}`}>{cfg.label}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => openLead(lead.id)} className="text-sm font-semibold text-blue-600 hover:text-blue-700">Открыть</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
            {activeLead ? (
              <div className="space-y-5">
                <div>
                  <p className="text-sm font-bold text-slate-950">Заявка #{activeLead.id}</p>
                  <p className="mt-1 text-xs text-slate-400">{new Date(activeLead.created_at).toLocaleString('ru')}</p>
                </div>
                <div className="space-y-3">
                  {(activeLead.answers || []).map((answer, i) => (
                    <div key={i} className="rounded-2xl bg-white p-3">
                      <p className="text-xs text-slate-400">{answer.question}</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{answer.answer}</p>
                    </div>
                  ))}
                </div>
                <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3} className="builder-input resize-none" placeholder="Комментарий к смене статуса" />
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(LEAD_STATUSES).map(([key, cfg]) => (
                    <button key={key} onClick={() => changeStatus(activeLead.id, key)} className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${activeLead.status === key ? cfg.className : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200'}`}>
                      {cfg.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[280px] items-center justify-center text-center">
                <div>
                  <p className="text-sm font-semibold text-slate-700">Выберите заявку</p>
                  <p className="mt-1 text-xs text-slate-400">Детали и статус откроются здесь.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </BuilderModal>
  )
}
