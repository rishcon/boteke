import { useState } from 'react'
import { ChevronDown, ChevronUp, FormInput, Plus, Trash2 } from 'lucide-react'
import { BuilderModal } from './BuilderModal'
import { createQuestion, deleteQuestion, updateQuestion } from '../../api/forms'

export function FormEditorModal({ form, onClose, onQuestionsChange }) {
  const [questions, setQuestions] = useState(
    [...(form.questions || [])].sort((a, b) => a.sort_order - b.sort_order)
  )
  const [newText, setNewText] = useState('')
  const [adding, setAdding] = useState(false)

  const syncUp = (updated) => {
    const sorted = [...updated].sort((a, b) => a.sort_order - b.sort_order)
    setQuestions(sorted)
    onQuestionsChange(form.id, sorted)
  }

  const rename = async (questionId, text) => {
    await updateQuestion(questionId, { question_text: text })
    syncUp(questions.map(q => q.id === questionId ? { ...q, question_text: text } : q))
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
        question_type: 'text',
        required: true,
        sort_order: maxOrder + 1,
      })
      syncUp([...questions, q])
      setNewText('')
    } finally {
      setAdding(false)
    }
  }

  return (
    <BuilderModal
      title={form.title}
      subtitle={`${questions.length} ${questions.length === 1 ? 'вопрос' : questions.length < 5 ? 'вопроса' : 'вопросов'}`}
      icon={FormInput}
      onClose={onClose}
    >
      <div className="space-y-2">
        {questions.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-400">
            Вопросов пока нет — добавьте первый
          </p>
        )}

        {questions.map((q, idx) => (
          <div key={q.id} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
            <span className="w-5 shrink-0 text-center text-xs font-bold text-slate-300">{idx + 1}</span>
            <input
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              value={q.question_text}
              onChange={e => {
                setQuestions(prev => prev.map(item => item.id === q.id ? { ...item, question_text: e.target.value } : item))
              }}
              onBlur={e => rename(q.id, e.target.value)}
            />
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                onClick={() => move(idx, -1)}
                disabled={idx === 0}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30"
              >
                <ChevronUp size={14} />
              </button>
              <button
                onClick={() => move(idx, 1)}
                disabled={idx === questions.length - 1}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30"
              >
                <ChevronDown size={14} />
              </button>
              <button
                onClick={() => remove(q.id)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-500"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        <input
          className="builder-input flex-1"
          placeholder="Текст нового вопроса..."
          value={newText}
          onChange={e => setNewText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && add()}
        />
        <button
          onClick={add}
          disabled={adding || !newText.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          <Plus size={14} />
          Добавить
        </button>
      </div>
    </BuilderModal>
  )
}
