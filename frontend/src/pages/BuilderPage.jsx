import { useEffect, useCallback, useReducer, useRef, useMemo, useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import {
  getButtons, createButton, updateButton, deleteButton,
} from '../api/buttons'
import {
  getForms, createForm, updateForm, deleteForm,
  createQuestion, updateQuestion, deleteQuestion,
} from '../api/forms'

// ── Constants ────────────────────────────────────────────────────────────────

const ACTION_META = {
  show_text:    { label: 'Текст',    icon: '💬', color: 'bg-violet-100 text-violet-700' },
  open_form:    { label: 'Форма',    icon: '📋', color: 'bg-emerald-100 text-emerald-700' },
  open_url:     { label: 'Ссылка',   icon: '🔗', color: 'bg-amber-100 text-amber-700' },
  back_to_menu: { label: 'В меню',   icon: '🏠', color: 'bg-slate-100 text-slate-500' },
  // legacy compat
  text:         { label: 'Текст',    icon: '💬', color: 'bg-violet-100 text-violet-700' },
  form:         { label: 'Форма',    icon: '📋', color: 'bg-emerald-100 text-emerald-700' },
  url:          { label: 'Ссылка',   icon: '🔗', color: 'bg-amber-100 text-amber-700' },
}

const normalizeType = (t) =>
  ({ text: 'show_text', form: 'open_form', url: 'open_url' }[t] ?? t)

const ACTION_OPTIONS = [
  { value: 'show_text',    icon: '💬', label: 'Показать текст' },
  { value: 'open_form',    icon: '📋', label: 'Открыть форму' },
  { value: 'open_url',     icon: '🔗', label: 'Открыть ссылку' },
  { value: 'back_to_menu', icon: '🏠', label: 'Главное меню' },
]

// ── Reducer ──────────────────────────────────────────────────────────────────

const init = { buttons: [], forms: [], selection: null, loading: true }

function reducer(s, a) {
  switch (a.type) {
    case 'INIT':
      return { ...s, buttons: a.buttons, forms: a.forms, loading: false }
    case 'ADD_BTN':
      return { ...s, buttons: [...s.buttons, a.btn], selection: { kind: 'button', id: a.btn.id } }
    case 'UPD_BTN':
      return { ...s, buttons: s.buttons.map(b => b.id === a.btn.id ? a.btn : b) }
    case 'SET_BTNS':
      return { ...s, buttons: a.buttons }
    case 'DEL_BTN':
      return {
        ...s,
        buttons: s.buttons.filter(b => b.id !== a.id),
        selection: s.selection?.kind === 'button' && s.selection.id === a.id ? null : s.selection,
      }
    case 'ADD_FORM':
      return { ...s, forms: [...s.forms, a.form], selection: { kind: 'form', id: a.form.id } }
    case 'UPD_FORM':
      return { ...s, forms: s.forms.map(f => f.id === a.form.id ? { ...f, ...a.form } : f) }
    case 'DEL_FORM':
      return {
        ...s,
        forms: s.forms.filter(f => f.id !== a.id),
        selection: s.selection?.kind === 'form' && s.selection.id === a.id ? null : s.selection,
      }
    case 'UPD_QS':
      return { ...s, forms: s.forms.map(f => f.id === a.formId ? { ...f, questions: a.questions } : f) }
    case 'SELECT':
      return { ...s, selection: a.sel }
    default:
      return s
  }
}

// ── Shared: Save badge ───────────────────────────────────────────────────────

function SaveBadge({ status }) {
  if (status === 'idle') return null
  const cfg = {
    pending: ['text-slate-400', '● Изменено'],
    saving:  ['text-blue-500 animate-pulse', '↻ Сохраняем...'],
    saved:   ['text-emerald-500', '✓ Сохранено'],
    error:   ['text-red-400', '✕ Ошибка'],
  }
  const [cls, label] = cfg[status] ?? ['text-slate-400', '']
  return <span className={`text-[11px] font-medium transition-all ${cls}`}>{label}</span>
}

// ── Shared: Action badge ─────────────────────────────────────────────────────

function ActionBadge({ type }) {
  const m = ACTION_META[type] ?? { label: type, icon: '?', color: 'bg-slate-100 text-slate-500' }
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium ${m.color}`}>
      {m.icon} {m.label}
    </span>
  )
}

// ── Telegram Preview ─────────────────────────────────────────────────────────

function TelegramPreview({ bot, buttons, forms, selection }) {
  const selBtn  = selection?.kind === 'button' ? buttons.find(b => b.id === selection.id) : null
  const selForm = selection?.kind === 'form'   ? forms.find(f => f.id === selection.id)
                : selBtn?.action_type === 'open_form' || selBtn?.action_type === 'form'
                  ? forms.find(f => f.id === selBtn.target_form_id)
                  : null

  const showText = selBtn && (selBtn.action_type === 'show_text' || selBtn.action_type === 'text')
  const showUrl  = selBtn && (selBtn.action_type === 'open_url'  || selBtn.action_type === 'url')
  const showForm = !!selForm

  return (
    <div className="relative flex flex-col items-center select-none">
      <div className="absolute inset-0 bg-blue-400/10 blur-3xl rounded-full scale-150 -z-10 pointer-events-none" />

      <div className="w-[258px] bg-slate-900 rounded-[2.5rem] shadow-2xl border-4 border-slate-800 overflow-hidden">
        {/* status bar */}
        <div className="bg-slate-900 flex justify-between items-center px-5 pt-3 pb-1">
          <span className="text-white/70 text-[11px] font-medium">9:41</span>
          <span className="text-white/50 text-[11px]">●●●</span>
        </div>

        {/* tg header */}
        <div className="bg-[#2AABEE] px-4 py-2.5 flex items-center gap-2.5">
          <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-sm flex-shrink-0">🤖</div>
          <div className="min-w-0">
            <p className="text-white text-[12px] font-semibold leading-tight truncate">
              {bot?.name || 'Ваш бот'}
            </p>
            <p className="text-white/60 text-[10px]">online</p>
          </div>
          <div className="ml-auto flex gap-2.5 opacity-50 flex-shrink-0">
            <span className="text-white text-[13px]">🔍</span>
            <span className="text-white text-[13px]">⋮</span>
          </div>
        </div>

        {/* chat */}
        <div className="h-[360px] bg-[#e5ddd5] p-3 flex flex-col gap-2 overflow-y-auto">
          {/* welcome bubble */}
          <div className="flex items-end gap-1">
            <div className="w-5 h-5 bg-[#2AABEE]/20 rounded-full flex-shrink-0 flex items-center justify-center text-[9px]">🤖</div>
            <div className="bg-white rounded-xl rounded-tl-none p-2.5 max-w-[86%] shadow-sm">
              <p className="text-[11px] text-slate-700 leading-relaxed">
                {bot?.welcome_text || 'Добро пожаловать! Выберите нужный раздел.'}
              </p>
              <span className="text-[9px] text-slate-300 mt-0.5 block text-right">9:41</span>
            </div>
          </div>

          {/* text response */}
          {showText && selBtn.content && (
            <div className="flex items-end gap-1">
              <div className="w-5 h-5 bg-[#2AABEE]/20 rounded-full flex-shrink-0 flex items-center justify-center text-[9px]">🤖</div>
              <div className="bg-white rounded-xl rounded-tl-none p-2.5 max-w-[86%] shadow-sm">
                <p className="text-[11px] text-slate-700 leading-relaxed">{selBtn.content}</p>
                <span className="text-[9px] text-slate-300 mt-0.5 block text-right">9:41</span>
              </div>
            </div>
          )}

          {/* url response */}
          {showUrl && (
            <div className="flex items-end gap-1">
              <div className="w-5 h-5 bg-[#2AABEE]/20 rounded-full flex-shrink-0 flex items-center justify-center text-[9px]">🤖</div>
              <div className="bg-white rounded-xl rounded-tl-none p-2.5 max-w-[86%] shadow-sm">
                <p className="text-[11px] text-slate-500 mb-2">Нажмите кнопку ниже:</p>
                <div className="bg-[#2AABEE]/10 border border-[#2AABEE]/25 rounded-lg py-1.5 text-center">
                  <p className="text-[10px] text-[#2AABEE] font-semibold">🔗 Открыть ссылку</p>
                </div>
                <span className="text-[9px] text-slate-300 mt-0.5 block text-right">9:41</span>
              </div>
            </div>
          )}

          {/* form preview */}
          {showForm && selForm && (
            <div className="flex items-end gap-1">
              <div className="w-5 h-5 bg-[#2AABEE]/20 rounded-full flex-shrink-0 flex items-center justify-center text-[9px]">🤖</div>
              <div className="bg-white rounded-xl rounded-tl-none p-2.5 max-w-[86%] shadow-sm">
                {selForm.intro_message && (
                  <p className="text-[11px] text-slate-600 mb-1.5">{selForm.intro_message}</p>
                )}
                <p className="text-[11px] font-semibold text-slate-800 mb-1.5">{selForm.title}</p>
                {(selForm.questions || []).slice(0, 3).map((q, i) => (
                  <p key={q.id} className="text-[10px] text-slate-500 leading-snug">
                    {i + 1}. {q.question_text}
                  </p>
                ))}
                {(selForm.questions?.length || 0) > 3 && (
                  <p className="text-[10px] text-slate-400 mt-1">ещё {selForm.questions.length - 3}...</p>
                )}
                <span className="text-[9px] text-slate-300 mt-0.5 block text-right">9:41</span>
              </div>
            </div>
          )}

          {/* inline keyboard */}
          {!showText && !showUrl && !showForm && (
            <div className="flex flex-col gap-1 mt-1">
              {buttons.length === 0
                ? <p className="text-center text-[10px] text-slate-400 py-4">Нет кнопок</p>
                : buttons.map(btn => (
                    <div
                      key={btn.id}
                      className={`w-full text-[11px] py-1.5 px-3 rounded-lg text-center transition-colors ${
                        selection?.kind === 'button' && selection.id === btn.id
                          ? 'bg-[#2AABEE] text-white shadow'
                          : 'bg-[#2AABEE]/75 text-white'
                      }`}
                    >
                      {btn.text}
                    </div>
                  ))
              }
            </div>
          )}
        </div>

        {/* input */}
        <div className="bg-[#f0f0f0] px-3 py-2 flex items-center gap-2">
          <div className="flex-1 bg-white rounded-full px-3 py-1.5">
            <span className="text-[10px] text-gray-400">Сообщение...</span>
          </div>
          <div className="w-7 h-7 bg-[#2AABEE] rounded-full flex items-center justify-center text-white text-[11px]">➤</div>
        </div>
      </div>

      <p className="text-[11px] text-slate-400 mt-3 font-medium">Превью бота</p>
    </div>
  )
}

// ── Button Editor ────────────────────────────────────────────────────────────

function ButtonEditor({ button, forms, dispatch }) {
  const [f, setF] = useState({
    text:           button.text,
    action_type:    normalizeType(button.action_type),
    content:        button.content  ?? '',
    url:            button.url      ?? '',
    target_form_id: button.target_form_id ?? '',
  })
  const [saveStatus, setSaveStatus] = useState('idle')
  const timer    = useRef(null)
  const firstRef = useRef(true)

  useEffect(() => {
    setF({
      text:           button.text,
      action_type:    normalizeType(button.action_type),
      content:        button.content  ?? '',
      url:            button.url      ?? '',
      target_form_id: button.target_form_id ?? '',
    })
    firstRef.current = true
  }, [button.id])

  const set = useCallback((k, v) => setF(prev => ({ ...prev, [k]: v })), [])

  useEffect(() => {
    if (firstRef.current) { firstRef.current = false; return }
    setSaveStatus('pending')
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      setSaveStatus('saving')
      try {
        const payload = {
          text:           f.text,
          action_type:    f.action_type,
          content:        f.action_type === 'show_text'  ? f.content        : null,
          url:            f.action_type === 'open_url'   ? f.url            : null,
          target_form_id: f.action_type === 'open_form'  ? (Number(f.target_form_id) || null) : null,
        }
        const updated = await updateButton(button.id, payload)
        dispatch({ type: 'UPD_BTN', btn: updated })
        setSaveStatus('saved')
        setTimeout(() => setSaveStatus('idle'), 2000)
      } catch {
        setSaveStatus('error')
      }
    }, 700)
    return () => clearTimeout(timer.current)
  }, [f])

  const handleDelete = async () => {
    await deleteButton(button.id)
    dispatch({ type: 'DEL_BTN', id: button.id })
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Кнопка</h3>
        <SaveBadge status={saveStatus} />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
          Текст кнопки
        </label>
        <input
          type="text"
          value={f.text}
          onChange={e => set('text', e.target.value)}
          className="input-field text-sm"
          placeholder="Например: 📅 Записаться"
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Действие
        </label>
        <div className="grid grid-cols-2 gap-2">
          {ACTION_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => set('action_type', opt.value)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-all ${
                f.action_type === opt.value
                  ? 'bg-blue-50 border-blue-300 text-blue-700 shadow-sm'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span>{opt.icon}</span>
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {f.action_type === 'show_text' && (
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
            Ответный текст
          </label>
          <textarea
            value={f.content}
            onChange={e => set('content', e.target.value)}
            rows={5}
            className="input-field text-sm resize-none"
            placeholder="Текст, который отправит бот..."
          />
        </div>
      )}

      {f.action_type === 'open_url' && (
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
            Ссылка
          </label>
          <input
            type="url"
            value={f.url}
            onChange={e => set('url', e.target.value)}
            className="input-field text-sm"
            placeholder="https://..."
          />
        </div>
      )}

      {f.action_type === 'open_form' && (
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
            Форма
          </label>
          {forms.length === 0 ? (
            <div className="bg-slate-50 rounded-xl px-4 py-3 text-xs text-slate-400 text-center">
              Сначала создайте форму
            </div>
          ) : (
            <select
              value={f.target_form_id}
              onChange={e => set('target_form_id', e.target.value)}
              className="input-field text-sm"
            >
              <option value="">Выберите форму</option>
              {forms.map(form => (
                <option key={form.id} value={form.id}>{form.title}</option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="pt-2 border-t border-slate-100">
        <button
          onClick={handleDelete}
          className="w-full flex items-center justify-center gap-2 py-2.5 text-sm text-red-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
        >
          <span>🗑</span> Удалить кнопку
        </button>
      </div>
    </div>
  )
}

// ── Form Editor ──────────────────────────────────────────────────────────────

function FormEditor({ form, dispatch }) {
  const [f, setF] = useState({
    title:           form.title,
    intro_message:   form.intro_message   ?? '',
    success_message: form.success_message ?? '',
  })
  const [saveStatus, setSaveStatus] = useState('idle')
  const timer    = useRef(null)
  const firstRef = useRef(true)
  const [newQ, setNewQ]   = useState('')
  const [adding, setAdding] = useState(false)
  const dragIdx = useRef(null)
  const dragOver = useRef(null)
  const [dragging, setDragging] = useState(null)

  useEffect(() => {
    setF({
      title:           form.title,
      intro_message:   form.intro_message   ?? '',
      success_message: form.success_message ?? '',
    })
    firstRef.current = true
  }, [form.id])

  const set = useCallback((k, v) => setF(prev => ({ ...prev, [k]: v })), [])

  useEffect(() => {
    if (firstRef.current) { firstRef.current = false; return }
    setSaveStatus('pending')
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      setSaveStatus('saving')
      try {
        const updated = await updateForm(form.id, f)
        dispatch({ type: 'UPD_FORM', form: { ...form, ...updated } })
        setSaveStatus('saved')
        setTimeout(() => setSaveStatus('idle'), 2000)
      } catch {
        setSaveStatus('error')
      }
    }, 700)
    return () => clearTimeout(timer.current)
  }, [f])

  const questions = useMemo(
    () => [...(form.questions ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    [form.questions],
  )

  const handleAddQ = async () => {
    if (!newQ.trim()) return
    setAdding(true)
    try {
      const q = await createQuestion(form.id, {
        question_text: newQ.trim(),
        question_type: 'text',
        is_required: true,
        sort_order: questions.length,
      })
      dispatch({ type: 'UPD_QS', formId: form.id, questions: [...questions, q] })
      setNewQ('')
    } finally {
      setAdding(false)
    }
  }

  const handleDelQ = async (qId) => {
    await deleteQuestion(qId)
    dispatch({ type: 'UPD_QS', formId: form.id, questions: questions.filter(q => q.id !== qId) })
  }

  const handleDragStart = (e, idx) => {
    dragIdx.current = idx
    setDragging(idx)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e, idx) => {
    e.preventDefault()
    dragOver.current = idx
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    const from = dragIdx.current
    const to   = dragOver.current
    setDragging(null)
    if (from === null || to === null || from === to) return
    const reordered = [...questions]
    const [moved] = reordered.splice(from, 1)
    reordered.splice(to, 0, moved)
    const withOrder = reordered.map((q, i) => ({ ...q, sort_order: i }))
    dispatch({ type: 'UPD_QS', formId: form.id, questions: withOrder })
    dragIdx.current  = null
    dragOver.current = null
    await Promise.all(withOrder.map(q => updateQuestion(q.id, { sort_order: q.sort_order }).catch(() => {})))
  }

  const handleDelForm = async () => {
    await deleteForm(form.id)
    dispatch({ type: 'DEL_FORM', id: form.id })
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Форма</h3>
        <SaveBadge status={saveStatus} />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
          Название
        </label>
        <input
          type="text"
          value={f.title}
          onChange={e => set('title', e.target.value)}
          className="input-field text-sm"
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
          Вступительное сообщение
        </label>
        <textarea
          value={f.intro_message}
          onChange={e => set('intro_message', e.target.value)}
          rows={2}
          className="input-field text-sm resize-none"
          placeholder="Необязательно: текст перед первым вопросом"
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
          Сообщение после отправки
        </label>
        <textarea
          value={f.success_message}
          onChange={e => set('success_message', e.target.value)}
          rows={2}
          className="input-field text-sm resize-none"
          placeholder="Спасибо! Мы вам перезвоним."
        />
      </div>

      {/* Questions */}
      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Вопросы · {questions.length}
        </label>

        <div
          className="space-y-1.5 mb-3"
          onDragOver={e => e.preventDefault()}
          onDrop={handleDrop}
        >
          {questions.length === 0 && (
            <div className="text-xs text-slate-400 text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Добавьте вопросы ниже
            </div>
          )}
          {questions.map((q, i) => (
            <div
              key={q.id}
              draggable
              onDragStart={e => handleDragStart(e, i)}
              onDragOver={e => handleDragOver(e, i)}
              className={`flex items-start gap-2 bg-white border rounded-xl px-3 py-2.5 group transition-all ${
                dragging === i
                  ? 'opacity-40 border-blue-300 shadow-md'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
              } cursor-grab active:cursor-grabbing`}
            >
              <span className="text-slate-300 text-[13px] mt-0.5 select-none flex-shrink-0">⠿</span>
              <span className="text-[11px] text-slate-400 font-mono w-4 mt-0.5 flex-shrink-0">{i + 1}.</span>
              <span className="flex-1 text-xs text-slate-700 leading-snug">{q.question_text}</span>
              <button
                onClick={() => handleDelQ(q.id)}
                className="text-slate-200 hover:text-red-400 transition-colors text-sm opacity-0 group-hover:opacity-100 flex-shrink-0 leading-none"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newQ}
            onChange={e => setNewQ(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddQ()}
            className="input-field text-sm flex-1 py-2.5"
            placeholder="Новый вопрос..."
          />
          <button
            onClick={handleAddQ}
            disabled={adding || !newQ.trim()}
            className="btn-primary px-3 py-2 text-sm disabled:opacity-40"
          >
            {adding ? '...' : '+'}
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100">
        <button
          onClick={handleDelForm}
          className="w-full flex items-center justify-center gap-2 py-2.5 text-sm text-red-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
        >
          <span>🗑</span> Удалить форму
        </button>
      </div>
    </div>
  )
}

// ── Left panel: button row ───────────────────────────────────────────────────

function BtnRow({ button, isSelected, onClick, onDragStart, onDragOver, isDragging }) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={e => { e.preventDefault(); onDragOver() }}
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all group select-none ${
        isSelected
          ? 'bg-blue-50 border border-blue-100'
          : 'hover:bg-slate-50 border border-transparent'
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <span className="text-slate-300 text-[13px] cursor-grab select-none flex-shrink-0 leading-none">⠿</span>
      <div className="flex-1 min-w-0">
        <p className={`text-[13px] truncate font-medium leading-tight mb-0.5 ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>
          {button.text}
        </p>
        <ActionBadge type={button.action_type} />
      </div>
    </div>
  )
}

// ── Left panel: form row ─────────────────────────────────────────────────────

function FormRow({ form, isSelected, onClick }) {
  const cnt = form.questions?.length ?? 0
  const plural = cnt === 1 ? 'вопрос' : cnt < 5 ? 'вопроса' : 'вопросов'
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all select-none ${
        isSelected ? 'bg-blue-50 border border-blue-100' : 'hover:bg-slate-50 border border-transparent'
      }`}
    >
      <span className={`text-base flex-shrink-0 ${isSelected ? '' : 'opacity-50'}`}>📋</span>
      <div className="flex-1 min-w-0">
        <p className={`text-[13px] truncate font-medium leading-tight mb-0.5 ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>
          {form.title}
        </p>
        <p className="text-[10px] text-slate-400">{cnt} {plural}</p>
      </div>
    </div>
  )
}

// ── Add button ───────────────────────────────────────────────────────────────

function AddBtn({ label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full mt-1 flex items-center justify-center gap-1.5 py-2 text-xs text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors border border-dashed border-slate-200 hover:border-blue-200"
    >
      + {label}
    </button>
  )
}

// ── Main ─────────────────────────────────────────────────────────────────────

export default function BuilderPage() {
  const { id }    = useParams()
  const { bot }   = useOutletContext()
  const [s, dispatch] = useReducer(reducer, init)
  const { buttons, forms, selection, loading } = s

  const dragBtnIdx  = useRef(null)
  const dragBtnOver = useRef(null)
  const [draggingBtnIdx, setDraggingBtnIdx] = useState(null)

  useEffect(() => {
    Promise.all([getButtons(id), getForms(id)]).then(([btns, fms]) => {
      dispatch({ type: 'INIT', buttons: btns, forms: fms })
    })
  }, [id])

  const select = useCallback((kind, itemId) => {
    dispatch({ type: 'SELECT', sel: { kind, id: itemId } })
  }, [])

  const handleCreateBtn = useCallback(async () => {
    const maxOrder = buttons.reduce((m, b) => Math.max(m, b.sort_order), -1)
    const btn = await createButton(id, {
      text: 'Новая кнопка', action_type: 'show_text', content: '', sort_order: maxOrder + 1,
    })
    dispatch({ type: 'ADD_BTN', btn })
  }, [id, buttons])

  const handleCreateForm = useCallback(async () => {
    const form = await createForm(id, {
      title: 'Новая форма', success_message: 'Спасибо! Мы вам перезвоним.',
    })
    dispatch({ type: 'ADD_FORM', form: { ...form, questions: [] } })
  }, [id])

  // Drag-to-reorder buttons
  const handleBtnDragStart = useCallback((idx) => {
    dragBtnIdx.current = idx
    setDraggingBtnIdx(idx)
  }, [])
  const handleBtnDragOver  = useCallback((idx) => { dragBtnOver.current = idx }, [])
  const handleBtnDrop      = useCallback(async (e) => {
    e.preventDefault()
    const from = dragBtnIdx.current
    const to   = dragBtnOver.current
    setDraggingBtnIdx(null)
    if (from === null || to === null || from === to) return
    const reordered = [...buttons]
    const [moved] = reordered.splice(from, 1)
    reordered.splice(to, 0, moved)
    const updated = reordered.map((b, i) => ({ ...b, sort_order: i }))
    dispatch({ type: 'SET_BTNS', buttons: updated })
    dragBtnIdx.current  = null
    dragBtnOver.current = null
    await Promise.all(updated.map(b => updateButton(b.id, { sort_order: b.sort_order }).catch(() => {})))
  }, [buttons])

  const selBtn  = selection?.kind === 'button' ? buttons.find(b => b.id === selection.id) : null
  const selForm = selection?.kind === 'form'   ? forms.find(f => f.id === selection.id)   : null

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex h-full overflow-hidden">

      {/* ── Left: lists ───────────────────────────────── */}
      <aside className="w-56 bg-white border-r border-slate-100 flex flex-col overflow-hidden flex-shrink-0">
        <div className="flex-1 overflow-y-auto p-3 space-y-5">

          {/* Buttons */}
          <section>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1 mb-1">
              Кнопки · {buttons.length}
            </p>
            <div onDrop={handleBtnDrop} onDragOver={e => e.preventDefault()}>
              {buttons.map((btn, i) => (
                <BtnRow
                  key={btn.id}
                  button={btn}
                  isSelected={selection?.kind === 'button' && selection.id === btn.id}
                  onClick={() => select('button', btn.id)}
                  onDragStart={() => handleBtnDragStart(i)}
                  onDragOver={() => handleBtnDragOver(i)}
                  isDragging={draggingBtnIdx === i}
                />
              ))}
            </div>
            {buttons.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-3 bg-slate-50 rounded-xl">Нет кнопок</p>
            )}
            <AddBtn label="Кнопка" onClick={handleCreateBtn} />
          </section>

          {/* Forms */}
          <section>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1 mb-1">
              Формы · {forms.length}
            </p>
            {forms.map(form => (
              <FormRow
                key={form.id}
                form={form}
                isSelected={selection?.kind === 'form' && selection.id === form.id}
                onClick={() => select('form', form.id)}
              />
            ))}
            {forms.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-3 bg-slate-50 rounded-xl">Нет форм</p>
            )}
            <AddBtn label="Форма" onClick={handleCreateForm} />
          </section>
        </div>
      </aside>

      {/* ── Center: preview ───────────────────────────── */}
      <main className="flex-1 flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50/40 p-8 overflow-hidden">
        <TelegramPreview bot={bot} buttons={buttons} forms={forms} selection={selection} />
      </main>

      {/* ── Right: editor ─────────────────────────────── */}
      <aside className="w-72 bg-white border-l border-slate-100 flex-shrink-0 overflow-y-auto">
        {selBtn ? (
          <div className="p-5">
            <ButtonEditor key={selBtn.id} button={selBtn} forms={forms} dispatch={dispatch} />
          </div>
        ) : selForm ? (
          <div className="p-5">
            <FormEditor key={selForm.id} form={selForm} dispatch={dispatch} />
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center min-h-[400px]">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl flex items-center justify-center text-2xl mb-4 shadow-sm">
              ✏️
            </div>
            <p className="text-sm font-semibold text-slate-700 mb-1">Редактор</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Выберите кнопку или форму слева, чтобы настроить
            </p>
          </div>
        )}
      </aside>

    </div>
  )
}
