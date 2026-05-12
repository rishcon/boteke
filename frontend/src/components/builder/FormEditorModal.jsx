import { useState } from 'react'
import { ChevronDown, ChevronUp, FormInput, Plus, Trash2 } from 'lucide-react'
import { BuilderModal } from './BuilderModal'
import { createQuestion, deleteQuestion, updateQuestion } from '../../api/forms'
import { useT } from '../../i18n/useT'

function useQuestionTypes() {
  const t = useT()
  return [
    ['text',     t('Обычный ответ', 'Кәдімгі жауап')],
    ['phone',    t('Телефон', 'Телефон')],
    ['email',    'Email'],
    ['number',   t('Число', 'Сан')],
    ['choice',   t('Выбор из кнопок', 'Түймелерден таңдау')],
    ['datetime', t('Дата или время', 'Күн немесе уақыт')],
  ]
}

function optionsToText(options) {
  return (options || []).join('\n')
}

function textToOptions(value) {
  return value.split('\n').map(item => item.trim()).filter(Boolean)
}

export function FormEditorModal({ form, onClose, onQuestionsChange }) {
  const t = useT()
  const QUESTION_TYPES = useQuestionTypes()
  const [questions, setQuestions] = useState(
    [...(form.questions || [])].sort((a, b) => a.sort_order - b.sort_order)
  )
  const [newText, setNewText] = useState('')
  const [newType, setNewType] = useState('text')
  const [adding, setAdding] = useState(false)

  const syncUp = (updated) => {
    const sorted = [...updated].sort((a, b) => a.sort_order - b.sort_order)
    setQuestions(sorted)
    onQuestionsChange(form.id, sorted)
  }

  const patchQuestion = async (questionId, patch) => {
    const updated = await updateQuestion(questionId, patch)
    syncUp(questions.map(q => q.id === questionId ? updated : q))
  }

  const move = async (index, dir) => {
    const swapIdx = index + dir
    if (swapIdx < 0 || swapIdx >= questions.length) return
    const a = questions[index]
    const b = questions[swapIdx]
    await Promise.all([
      updateQuestion(a.id, { sort_order: b.sort_order }),
      updateQuestion(b.id, { sort_order: a.sort_order }),
    ])
    syncUp(questions.map(q => {
      if (q.id === a.id) return { ...q, sort_order: b.sort_order }
      if (q.id === b.id) return { ...q, sort_order: a.sort_order }
      return q
    }))
  }

  const remove = async (questionId) => {
    await deleteQuestion(questionId)
    syncUp(questions.filter(q => q.id !== questionId))
  }

  const add = async () => {
    if (!newText.trim() || adding) return
    setAdding(true)
    try {
      const maxOrder = questions.reduce((m, q) => Math.max(m, q.sort_order), -1)
      const q = await createQuestion(form.id, {
        question_text: newText.trim(),
        question_type: newType,
        required: true,
        sort_order: maxOrder + 1,
        options_json: newType === 'choice' ? ['Да', 'Нет'] : null,
      })
      syncUp([...questions, q])
      setNewText('')
      setNewType('text')
    } finally {
      setAdding(false)
    }
  }

  return (
    <BuilderModal
      title={form.title}
      subtitle={`${questions.length} ${t(questions.length === 1 ? 'вопрос' : questions.length < 5 ? 'вопроса' : 'вопросов', 'сұрақ')}`}
      icon={FormInput}
      onClose={onClose}
    >
      <div className="space-y-3">
        {questions.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-400">
            {t('Вопросов пока нет - добавьте первый', 'Әзірге сұрақтар жоқ - біріншісін қосыңыз')}
          </p>
        )}

        {questions.map((q, idx) => (
          <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-2">
              <span className="w-5 shrink-0 text-center text-xs font-bold text-slate-300">{idx + 1}</span>
              <input
                className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                value={q.question_text}
                onChange={e => setQuestions(prev => prev.map(item => item.id === q.id ? { ...item, question_text: e.target.value } : item))}
                onBlur={e => patchQuestion(q.id, { question_text: e.target.value })}
              />
              <div className="flex shrink-0 items-center gap-0.5">
                <button onClick={() => move(idx, -1)} disabled={idx === 0} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30">
                  <ChevronUp size={14} />
                </button>
                <button onClick={() => move(idx, 1)} disabled={idx === questions.length - 1} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30">
                  <ChevronDown size={14} />
                </button>
                <button onClick={() => remove(q.id)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-500">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <select
                className="builder-input py-2 text-xs"
                value={q.question_type}
                onChange={e => patchQuestion(q.id, { question_type: e.target.value, options_json: e.target.value === 'choice' ? (q.options_json?.length ? q.options_json : ['Да', 'Нет']) : null })}
              >
                {QUESTION_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
                {t('Сохраняется как ответ', 'Жауап ретінде сақталады')}
              </div>
              <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                <input type="checkbox" checked={q.required} onChange={e => patchQuestion(q.id, { required: e.target.checked })} />
                {t('Обязательный', 'Міндетті')}
              </label>
            </div>

            {q.question_type === 'choice' && (
              <textarea
                rows={3}
                className="builder-input mt-2 resize-none text-xs"
                value={optionsToText(q.options_json)}
                onChange={e => setQuestions(prev => prev.map(item => item.id === q.id ? { ...item, options_json: textToOptions(e.target.value) } : item))}
                onBlur={e => patchQuestion(q.id, { options_json: textToOptions(e.target.value) })}
                placeholder={t('Каждый вариант с новой строки', 'Әр нұсқаны жаңа жолға жазыңыз')}
              />
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_140px_auto]">
        <input
          className="builder-input"
          placeholder={t('Текст нового вопроса...', 'Жаңа сұрақ мәтіні...')}
          value={newText}
          onChange={e => setNewText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && add()}
        />
        <select className="builder-input" value={newType} onChange={e => setNewType(e.target.value)}>
          {QUESTION_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button
          onClick={add}
          disabled={adding || !newText.trim()}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          <Plus size={14} />
          {t('Добавить', 'Қосу')}
        </button>
      </div>
    </BuilderModal>
  )
}
