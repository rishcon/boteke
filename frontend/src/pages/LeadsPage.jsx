import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getLeads, getLead, updateLeadStatus } from '../api/leads'

const STATUS_CONFIG = {
  new:         { label: 'Новая',       color: 'bg-blue-50 text-blue-700 border-blue-100' },
  in_progress: { label: 'В работе',    color: 'bg-yellow-50 text-yellow-700 border-yellow-100' },
  completed:   { label: 'Выполнена',   color: 'bg-green-50 text-green-700 border-green-100' },
  cancelled:   { label: 'Отменена',    color: 'bg-slate-50 text-slate-500 border-slate-100' },
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.new
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.color}`}>
      {cfg.label}
    </span>
  )
}

function LeadDrawer({ lead, onClose, onStatusChange }) {
  const [status, setStatus] = useState(lead.status)
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)

  const handleStatusChange = async (newStatus) => {
    setSaving(true)
    try {
      await updateLeadStatus(lead.id, newStatus, comment)
      setStatus(newStatus)
      onStatusChange(lead.id, newStatus)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white shadow-2xl flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div>
            <h3 className="font-semibold text-slate-900">Заявка #{lead.id}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{new Date(lead.created_at).toLocaleString('ru')}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-2xl leading-none">×</button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Client info */}
          <div className="card p-4">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Клиент</h4>
            <div className="space-y-2">
              {lead.telegram_name && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-slate-400 w-20">Имя</span>
                  <span className="text-sm font-medium text-slate-900">{lead.telegram_name}</span>
                </div>
              )}
              {lead.telegram_username && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-slate-400 w-20">Username</span>
                  <a
                    href={`https://t.me/${lead.telegram_username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline"
                  >
                    @{lead.telegram_username}
                  </a>
                </div>
              )}
              {lead.telegram_phone && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-slate-400 w-20">Телефон</span>
                  <span className="text-sm font-medium text-slate-900">{lead.telegram_phone}</span>
                </div>
              )}
            </div>
          </div>

          {/* Answers */}
          {lead.answers && lead.answers.length > 0 && (
            <div className="card p-4">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Ответы на вопросы</h4>
              <div className="space-y-3">
                {lead.answers.map((ans, i) => (
                  <div key={i}>
                    <p className="text-xs text-slate-400 mb-0.5">{ans.question}</p>
                    <p className="text-sm text-slate-900 font-medium">{ans.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Status */}
          <div className="card p-4">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Статус заявки</h4>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                <button
                  key={key}
                  onClick={() => handleStatusChange(key)}
                  disabled={saving || status === key}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                    status === key
                      ? cfg.color + ' ring-2 ring-offset-1 ring-blue-300'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300'
                  } disabled:cursor-not-allowed`}
                >
                  {cfg.label}
                </button>
              ))}
            </div>
            <textarea
              placeholder="Комментарий (необязательно)"
              value={comment}
              onChange={e => setComment(e.target.value)}
              rows={2}
              className="input-field text-sm mt-3 resize-none"
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LeadsPage() {
  const { id } = useParams()
  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [activeLead, setActiveLead] = useState(null)
  const [loadingLead, setLoadingLead] = useState(false)

  useEffect(() => {
    getLeads(id, statusFilter).then(setLeads).finally(() => setLoading(false))
  }, [id, statusFilter])

  const handleOpenLead = async (leadId) => {
    setLoadingLead(true)
    try {
      const lead = await getLead(leadId)
      setActiveLead(lead)
    } finally {
      setLoadingLead(false)
    }
  }

  const handleStatusChange = (leadId, newStatus) => {
    setLeads(ls => ls.map(l => l.id === leadId ? { ...l, status: newStatus } : l))
    if (activeLead?.id === leadId) setActiveLead(l => ({ ...l, status: newStatus }))
  }

  const filters = [
    { value: '',            label: 'Все' },
    { value: 'new',         label: 'Новые' },
    { value: 'in_progress', label: 'В работе' },
    { value: 'completed',   label: 'Выполнены' },
    { value: 'cancelled',   label: 'Отменены' },
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-8 py-5 flex items-center justify-between flex-shrink-0">
        <h1 className="text-lg font-bold text-slate-900">Заявки</h1>
        <div className="flex gap-2">
          {filters.map(f => (
            <button
              key={f.value}
              onClick={() => { setStatusFilter(f.value); setLoading(true) }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                statusFilter === f.value
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto px-8 py-6">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : leads.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-4xl mb-3">📭</div>
            <p className="text-slate-500 text-sm">Заявок пока нет</p>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3">Дата</th>
                  <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3">Клиент</th>
                  <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3">Username</th>
                  <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3">Статус</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {leads.map(lead => (
                  <tr key={lead.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3.5 text-sm text-slate-500 whitespace-nowrap">
                      {new Date(lead.created_at).toLocaleDateString('ru')}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-medium text-slate-900">
                      {lead.telegram_name || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-slate-500">
                      {lead.telegram_username ? `@${lead.telegram_username}` : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={lead.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => handleOpenLead(lead.id)}
                        disabled={loadingLead}
                        className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                      >
                        Открыть →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {activeLead && (
        <LeadDrawer
          lead={activeLead}
          onClose={() => setActiveLead(null)}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  )
}
