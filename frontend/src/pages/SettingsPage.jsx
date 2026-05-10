import { useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { updateBot, deleteBot } from '../api/bots'

export default function SettingsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { bot, setBot } = useOutletContext()
  const [form, setForm] = useState({
    name: bot?.name || '',
    description: bot?.description || '',
    greeting_text: bot?.greeting_text || '',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true); setError(''); setSaved(false)
    try {
      const updated = await updateBot(id, form)
      setBot(updated)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await deleteBot(id)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка удаления')
      setDeleting(false)
      setShowDeleteConfirm(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto px-8 py-8">
      <h1 className="text-xl font-bold text-slate-900 mb-1">Настройки бота</h1>
      <p className="text-slate-500 text-sm mb-8">Измените основные параметры вашего бота</p>

      {error && (
        <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-3 mb-5">{error}</div>
      )}
      {saved && (
        <div className="bg-green-50 border border-green-100 text-green-700 text-sm rounded-xl px-4 py-3 mb-5">
          ✓ Изменения сохранены
        </div>
      )}

      <form onSubmit={handleSave} className="card p-6 space-y-5 mb-6">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Название бота</label>
          <input
            type="text"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            required
            className="input-field"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Описание</label>
          <textarea
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            rows={2}
            className="input-field resize-none"
            placeholder="Кратко о вашем боте..."
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Приветственное сообщение</label>
          <textarea
            value={form.greeting_text}
            onChange={e => setForm(f => ({ ...f, greeting_text: e.target.value }))}
            rows={3}
            className="input-field resize-none"
            placeholder="Текст, который увидит пользователь при старте бота"
          />
          <p className="text-xs text-slate-400 mt-1">Это сообщение отправляется при команде /start</p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="btn-primary w-full py-2.5 disabled:opacity-60"
        >
          {saving ? 'Сохраняем...' : 'Сохранить изменения'}
        </button>
      </form>

      {/* Danger zone */}
      <div className="card p-5 border-red-100">
        <h3 className="text-sm font-semibold text-red-600 mb-3">Опасная зона</h3>
        <p className="text-xs text-slate-500 mb-4 leading-relaxed">
          Удаление бота приведёт к потере всех данных: кнопок, форм и заявок. Это действие необратимо.
        </p>
        {!showDeleteConfirm ? (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="px-4 py-2.5 text-sm font-medium text-red-600 border border-red-200 rounded-xl hover:bg-red-50 transition-colors w-full"
          >
            Удалить бота
          </button>
        ) : (
          <div className="bg-red-50 border border-red-100 rounded-xl p-4">
            <p className="text-sm font-medium text-red-700 mb-3">Вы уверены? Это действие нельзя отменить.</p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2 text-sm border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Отмена
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2 text-sm bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors disabled:opacity-60"
              >
                {deleting ? 'Удаляем...' : 'Удалить'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
