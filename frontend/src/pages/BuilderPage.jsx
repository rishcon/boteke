import { useEffect, useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import { getButtons, createButton, updateButton, deleteButton } from '../api/buttons'
import { getForms, createForm, updateForm, deleteForm, createQuestion, updateQuestion, deleteQuestion } from '../api/forms'

/* ── Telegram preview ───────────────────────────────────── */
function TelegramPreview({ bot, buttons, forms, activeButtonId }) {
  const activeBtn = buttons.find(b => b.id === activeButtonId)
  const activeForm = activeBtn?.action_type === 'form' ? forms.find(f => f.id === activeBtn.target_form_id) : null

  return (
    <div className="relative w-[260px] h-[500px] flex-shrink-0 mx-auto">
      <div className="absolute inset-0 bg-blue-400/10 blur-3xl rounded-full scale-110 -z-10" />
      <div className="w-full h-full bg-slate-900 rounded-[2.5rem] shadow-xl border-4 border-slate-800 overflow-hidden flex flex-col">
        {/* status bar */}
        <div className="bg-slate-900 flex justify-between items-center px-5 pt-3 pb-1">
          <span className="text-white text-[11px] font-medium">9:41</span>
          <span className="text-white text-[11px]">◆ ◆ ◆</span>
        </div>
        {/* header */}
        <div className="bg-[#2AABEE] px-4 py-2.5 flex items-center gap-3">
          <div className="w-7 h-7 bg-white/20 rounded-full flex items-center justify-center text-xs">🤖</div>
          <div>
            <p className="text-white text-[11px] font-semibold">{bot?.name || 'Ваш бот'}</p>
            <p className="text-white/70 text-[9px]">бот</p>
          </div>
        </div>
        {/* chat */}
        <div className="flex-1 bg-[#e5ddd5] p-3 flex flex-col justify-end gap-2 overflow-hidden">
          {activeForm ? (
            <div className="flex flex-col gap-2">
              <div className="bg-white rounded-xl rounded-tl-none p-3 max-w-[85%] shadow-sm">
                <p className="text-[11px] text-slate-700 font-medium mb-1">{activeForm.title}</p>
                {activeForm.questions?.slice(0, 2).map(q => (
                  <p key={q.id} className="text-[10px] text-slate-500">• {q.question_text}</p>
                ))}
                {(activeForm.questions?.length ?? 0) > 2 && (
                  <p className="text-[10px] text-slate-400">...ещё {activeForm.questions.length - 2} вопроса</p>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="bg-white rounded-xl rounded-tl-none p-3 max-w-[85%] shadow-sm">
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {bot?.greeting_text || 'Добро пожаловать! Выберите нужный раздел.'}
                </p>
              </div>
              {buttons.length > 0 && (
                <div className="flex flex-col gap-1.5 w-full">
                  {buttons.map(btn => (
                    <button
                      key={btn.id}
                      className={`w-full text-[11px] py-1.5 px-3 rounded-lg text-center transition-colors ${
                        btn.id === activeButtonId
                          ? 'bg-[#2AABEE] text-white'
                          : 'bg-[#2AABEE]/80 text-white hover:bg-[#2AABEE]'
                      }`}
                    >
                      {btn.text}
                    </button>
                  ))}
                </div>
              )}
              {buttons.length === 0 && (
                <div className="text-center text-[10px] text-slate-400 py-2">Добавьте кнопки...</div>
              )}
            </>
          )}
        </div>
        {/* input */}
        <div className="bg-[#f0f0f0] px-3 py-2 flex items-center gap-2 border-t border-gray-200">
          <div className="flex-1 bg-white rounded-full px-3 py-1.5">
            <span className="text-[10px] text-gray-400">Сообщение...</span>
          </div>
          <div className="w-6 h-6 bg-[#2AABEE] rounded-full flex items-center justify-center">
            <span className="text-white text-[10px]">↑</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── Button editor ──────────────────────────────────────── */
function ButtonEditor({ button, forms, onSave, onDelete }) {
  const [text, setText] = useState(button.text)
  const [actionType, setActionType] = useState(button.action_type || 'text')
  const [content, setContent] = useState(button.content || '')
  const [targetFormId, setTargetFormId] = useState(button.target_form_id || '')
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await onSave(button.id, { text, action_type: actionType, content, target_form_id: targetFormId || null })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1.5">Текст кнопки</label>
        <input type="text" value={text} onChange={e => setText(e.target.value)} className="input-field text-sm" placeholder="Например: 📅 Записаться" />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1.5">Действие</label>
        <select value={actionType} onChange={e => setActionType(e.target.value)} className="input-field text-sm">
          <option value="text">Показать текст</option>
          <option value="form">Открыть форму</option>
          <option value="url">Открыть ссылку</option>
        </select>
      </div>
      {actionType === 'text' && (
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Ответный текст</label>
          <textarea value={content} onChange={e => setContent(e.target.value)} rows={4} className="input-field text-sm resize-none" placeholder="Текст, который отправит бот" />
        </div>
      )}
      {actionType === 'url' && (
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Ссылка</label>
          <input type="url" value={content} onChange={e => setContent(e.target.value)} className="input-field text-sm" placeholder="https://..." />
        </div>
      )}
      {actionType === 'form' && (
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Форма</label>
          <select value={targetFormId} onChange={e => setTargetFormId(e.target.value)} className="input-field text-sm">
            <option value="">Выберите форму</option>
            {forms.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
          </select>
        </div>
      )}
      <div className="flex gap-2 pt-2">
        <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 py-2 text-sm disabled:opacity-60">
          {saving ? 'Сохраняем...' : 'Сохранить'}
        </button>
        <button onClick={() => onDelete(button.id)} className="px-3 py-2 text-red-500 hover:bg-red-50 rounded-xl text-sm transition-colors">
          🗑
        </button>
      </div>
    </div>
  )
}

/* ── Form editor ────────────────────────────────────────── */
function FormEditor({ form, onUpdate, onDelete }) {
  const [title, setTitle] = useState(form.title)
  const [successMsg, setSuccessMsg] = useState(form.success_message || '')
  const [questions, setQuestions] = useState(form.questions || [])
  const [newQuestion, setNewQuestion] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSaveForm = async () => {
    setSaving(true)
    try {
      await onUpdate(form.id, { title, success_message: successMsg })
    } finally {
      setSaving(false)
    }
  }

  const handleAddQuestion = async () => {
    if (!newQuestion.trim()) return
    const q = await createQuestion(form.id, { question_text: newQuestion, question_type: 'text', is_required: true })
    setQuestions(qs => [...qs, q])
    setNewQuestion('')
  }

  const handleDeleteQuestion = async (qId) => {
    await deleteQuestion(qId)
    setQuestions(qs => qs.filter(q => q.id !== qId))
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1.5">Название формы</label>
        <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="input-field text-sm" />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1.5">Сообщение после отправки</label>
        <textarea value={successMsg} onChange={e => setSuccessMsg(e.target.value)} rows={2} className="input-field text-sm resize-none" placeholder="Спасибо! Мы вам перезвоним." />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-2">Вопросы формы</label>
        <div className="space-y-1.5 mb-2">
          {questions.map((q, i) => (
            <div key={q.id} className="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-2">
              <span className="text-xs text-slate-400 w-4">{i + 1}.</span>
              <span className="flex-1 text-xs text-slate-700">{q.question_text}</span>
              <button onClick={() => handleDeleteQuestion(q.id)} className="text-slate-300 hover:text-red-400 transition-colors text-sm">×</button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newQuestion}
            onChange={e => setNewQuestion(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddQuestion()}
            className="input-field text-sm flex-1"
            placeholder="Введите вопрос..."
          />
          <button onClick={handleAddQuestion} className="btn-secondary px-3 py-2 text-sm">+</button>
        </div>
      </div>
      <div className="flex gap-2 pt-2">
        <button onClick={handleSaveForm} disabled={saving} className="btn-primary flex-1 py-2 text-sm disabled:opacity-60">
          {saving ? 'Сохраняем...' : 'Сохранить'}
        </button>
        <button onClick={() => onDelete(form.id)} className="px-3 py-2 text-red-500 hover:bg-red-50 rounded-xl text-sm transition-colors">
          🗑
        </button>
      </div>
    </div>
  )
}

/* ── Main page ──────────────────────────────────────────── */
export default function BuilderPage() {
  const { id } = useParams()
  const { bot } = useOutletContext()
  const [buttons, setButtons] = useState([])
  const [forms, setForms] = useState([])
  const [activeButtonId, setActiveButtonId] = useState(null)
  const [activeFormId, setActiveFormId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('buttons') // 'buttons' | 'forms'

  useEffect(() => {
    Promise.all([getButtons(id), getForms(id)]).then(([btns, fms]) => {
      setButtons(btns)
      setForms(fms)
    }).finally(() => setLoading(false))
  }, [id])

  const handleCreateButton = async () => {
    const btn = await createButton(id, { text: 'Новая кнопка', action_type: 'text', content: '' })
    setButtons(bs => [...bs, btn])
    setActiveButtonId(btn.id)
    setActiveFormId(null)
    setTab('buttons')
  }

  const handleSaveButton = async (btnId, data) => {
    const updated = await updateButton(btnId, data)
    setButtons(bs => bs.map(b => b.id === btnId ? updated : b))
  }

  const handleDeleteButton = async (btnId) => {
    await deleteButton(btnId)
    setButtons(bs => bs.filter(b => b.id !== btnId))
    if (activeButtonId === btnId) setActiveButtonId(null)
  }

  const handleCreateForm = async () => {
    const form = await createForm(id, { title: 'Новая форма', success_message: 'Спасибо! Мы вам перезвоним.' })
    setForms(fs => [...fs, { ...form, questions: [] }])
    setActiveFormId(form.id)
    setActiveButtonId(null)
    setTab('forms')
  }

  const handleSaveForm = async (formId, data) => {
    const updated = await updateForm(formId, data)
    setForms(fs => fs.map(f => f.id === formId ? { ...f, ...updated } : f))
  }

  const handleDeleteForm = async (formId) => {
    await deleteForm(formId)
    setForms(fs => fs.filter(f => f.id !== formId))
    if (activeFormId === formId) setActiveFormId(null)
  }

  const activeButton = buttons.find(b => b.id === activeButtonId)
  const activeForm = forms.find(f => f.id === activeFormId)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex h-full">
      {/* Left panel — lists */}
      <div className="w-56 bg-white border-r border-slate-100 flex flex-col flex-shrink-0">
        {/* Tabs */}
        <div className="flex border-b border-slate-100">
          {[{ id: 'buttons', label: 'Кнопки' }, { id: 'forms', label: 'Формы' }].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-3 text-xs font-medium transition-colors ${tab === t.id ? 'text-blue-700 border-b-2 border-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {tab === 'buttons' && (
            <>
              {buttons.map(btn => (
                <button
                  key={btn.id}
                  onClick={() => { setActiveButtonId(btn.id); setActiveFormId(null) }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors ${activeButtonId === btn.id ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  <span className="truncate block">{btn.text}</span>
                  <span className="text-xs opacity-60">{btn.action_type}</span>
                </button>
              ))}
              <button onClick={handleCreateButton} className="w-full text-left px-3 py-2 text-xs text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors flex items-center gap-1.5">
                + Добавить кнопку
              </button>
            </>
          )}
          {tab === 'forms' && (
            <>
              {forms.map(form => (
                <button
                  key={form.id}
                  onClick={() => { setActiveFormId(form.id); setActiveButtonId(null) }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors ${activeFormId === form.id ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  <span className="truncate block">{form.title}</span>
                  <span className="text-xs opacity-60">{form.questions?.length ?? 0} вопросов</span>
                </button>
              ))}
              <button onClick={handleCreateForm} className="w-full text-left px-3 py-2 text-xs text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors flex items-center gap-1.5">
                + Добавить форму
              </button>
            </>
          )}
        </div>
      </div>

      {/* Center — preview */}
      <div className="flex-1 flex items-center justify-center bg-slate-50 p-8">
        <TelegramPreview bot={bot} buttons={buttons} forms={forms} activeButtonId={activeButtonId} />
      </div>

      {/* Right — editor */}
      <div className="w-72 bg-white border-l border-slate-100 flex flex-col flex-shrink-0">
        {(activeButton || activeForm) ? (
          <div className="flex-1 overflow-y-auto p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              {activeButton ? 'Редактор кнопки' : 'Редактор формы'}
            </h3>
            {activeButton && (
              <ButtonEditor
                key={activeButton.id}
                button={activeButton}
                forms={forms}
                onSave={handleSaveButton}
                onDelete={handleDeleteButton}
              />
            )}
            {activeForm && (
              <FormEditor
                key={activeForm.id}
                form={activeForm}
                onUpdate={handleSaveForm}
                onDelete={handleDeleteForm}
              />
            )}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-center">
            <div>
              <div className="text-3xl mb-3">👈</div>
              <p className="text-sm text-slate-500 leading-relaxed">
                Выберите кнопку или форму слева, чтобы редактировать
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
