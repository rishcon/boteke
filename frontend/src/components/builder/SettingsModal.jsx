import { useState } from 'react'
import { Settings } from 'lucide-react'
import { BuilderModal } from './BuilderModal'
import { Field } from './Inspector'
import { deleteBot, updateBot } from '../../api/bots'

export function SettingsModal({ botId, bot, setBot, onClose, onDeleted }) {
  const [form, setForm]               = useState({ name: bot?.name || '', description: bot?.description || '', welcome_text: bot?.welcome_text || '' })
  const [saving, setSaving]           = useState(false)
  const [saved, setSaved]             = useState(false)
  const [confirmDelete, setConfirm]   = useState(false)
  const [error, setError]             = useState('')

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      setBot(await updateBot(botId, form))
      setSaved(true)
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось сохранить настройки.')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    await deleteBot(botId)
    onDeleted()
  }

  return (
    <BuilderModal title="Настройки" subtitle="Название, описание и базовые параметры бота" icon={Settings} onClose={onClose}>
      {error && <div className="mb-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}
      {saved && <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Изменения сохранены</div>}
      <form onSubmit={save} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5">
        <Field label="Название бота">
          <input className="builder-input" value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} />
        </Field>
        <Field label="Описание">
          <textarea rows={3} className="builder-input resize-none" value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} />
        </Field>
        <Field label="Приветствие старой логики">
          <textarea rows={4} className="builder-input resize-none" value={form.welcome_text} onChange={e => setForm(v => ({ ...v, welcome_text: e.target.value }))} />
        </Field>
        <button disabled={saving} className="builder-publish w-full disabled:opacity-50">
          {saving ? 'Сохраняем...' : 'Сохранить настройки'}
        </button>
      </form>
      <div className="mt-5 rounded-3xl border border-red-100 bg-red-50 p-5">
        <p className="text-sm font-bold text-red-700">Удаление бота</p>
        <p className="mt-2 text-sm leading-relaxed text-red-600/80">Будут удалены сценарии, формы, заявки и подключение Telegram. Это действие нельзя отменить.</p>
        {!confirmDelete ? (
          <button onClick={() => setConfirm(true)} className="mt-4 w-full rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100">
            Удалить бота
          </button>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => setConfirm(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600">Отмена</button>
            <button onClick={remove} className="rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white">Удалить</button>
          </div>
        )}
      </div>
    </BuilderModal>
  )
}
