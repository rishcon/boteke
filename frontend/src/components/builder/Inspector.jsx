import { useState } from 'react'
import { ArrowRight, ChevronDown, ChevronUp, Copy, MousePointer2, Plus, Trash2 } from 'lucide-react'
import { NODE_META } from './constants'
import { FormEditorModal } from './FormEditorModal'

export function Field({ label, children }) {
  return (
    <div>
      <p className="builder-label">{label}</p>
      <div className="mt-2">{children}</div>
    </div>
  )
}

function Panel({ title, subtitle, icon: Icon, children }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-100 px-6 py-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Icon size={18} />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{subtitle}</p>
          </div>
        </div>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>
    </div>
  )
}

export function Inspector({
  selectedNode, selectedEdge,
  forms, nodes, edges,
  onUpdateNode, onUpdateEdge,
  onDeleteNode, onDeleteEdge,
  onDuplicateNode, onCreateForm,
  onAddMenuButton, onSelectEdge,
  onUpdateFormQuestions,
}) {
  const [formEditorFormId, setFormEditorFormId] = useState(null)
  const formEditorForm = formEditorFormId ? forms.find(f => f.id === formEditorFormId) : null

  if (selectedEdge) {
    return (
      <Panel title="Переход" subtitle="Подпись кнопки или условие перехода" icon={ArrowRight}>
        <Field label="Текст кнопки">
          <input className="builder-input" value={selectedEdge.label || ''} onChange={e => onUpdateEdge(selectedEdge.id, { label: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ряд">
            <input type="number" min="0" className="builder-input" value={selectedEdge.data?.row ?? 0} onChange={e => onUpdateEdge(selectedEdge.id, { data: { ...selectedEdge.data, row: Number(e.target.value) || 0 } })} />
          </Field>
          <Field label="Порядок">
            <input type="number" min="0" className="builder-input" value={selectedEdge.data?.order ?? 0} onChange={e => onUpdateEdge(selectedEdge.id, { data: { ...selectedEdge.data, order: Number(e.target.value) || 0 } })} />
          </Field>
        </div>
        <Field label="Значение для условия">
          <input className="builder-input" placeholder="Например: да" value={selectedEdge.data?.condition_value || ''} onChange={e => onUpdateEdge(selectedEdge.id, { data: { ...selectedEdge.data, condition_value: e.target.value } })} />
        </Field>
        <button onClick={() => onDeleteEdge(selectedEdge.id)} className="builder-danger">
          <Trash2 size={15} /> Удалить переход
        </button>
      </Panel>
    )
  }

  if (!selectedNode) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-300">
          <MousePointer2 size={22} />
        </div>
        <p className="text-sm font-semibold text-slate-700">Выберите блок</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">Настройки блока, меню или перехода появятся здесь.</p>
      </div>
    )
  }

  const meta = NODE_META[selectedNode.type] || NODE_META.text
  const Icon = meta.icon
  const outgoing = edges
    .filter(e => e.source === selectedNode.id)
    .sort((a, b) => (a.data?.row ?? 0) - (b.data?.row ?? 0) || (a.data?.order ?? 0) - (b.data?.order ?? 0))

  const moveButton = (edgeId, dir) => {
    const idx = outgoing.findIndex(e => e.id === edgeId)
    const swapIdx = idx + dir
    if (swapIdx < 0 || swapIdx >= outgoing.length) return
    const a = outgoing[idx]
    const b = outgoing[swapIdx]
    onUpdateEdge(a.id, { data: { ...a.data, row: b.data?.row ?? 0 } })
    onUpdateEdge(b.id, { data: { ...b.data, row: a.data?.row ?? 0 } })
  }

  const selectedForm = selectedNode.type === 'form'
    ? forms.find(f => f.id === selectedNode.data?.form_id)
    : null

  return (
    <>
      <Panel title={meta.label} subtitle={meta.hint} icon={Icon}>
        {selectedNode.type !== 'start' && (
          <Field label="Название блока">
            <input className="builder-input" value={selectedNode.data?.title || ''} onChange={e => onUpdateNode(selectedNode.id, { title: e.target.value })} />
          </Field>
        )}

        {selectedNode.type === 'text' && (
          <Field label="Сообщение">
            <textarea rows={7} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} />
          </Field>
        )}

        {(selectedNode.type === 'menu' || selectedNode.type === 'reply_keyboard') && (
          <>
            <Field label={selectedNode.type === 'reply_keyboard' ? 'Текст над нижней клавиатурой' : 'Текст перед кнопками'}>
              <textarea rows={4} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} />
            </Field>
            {selectedNode.type === 'reply_keyboard' && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs leading-relaxed text-sky-900">
                Эти кнопки появятся внизу Telegram, рядом с полем ввода. Переход выбирается по точному названию кнопки.
              </div>
            )}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="builder-label">{selectedNode.type === 'reply_keyboard' ? 'Кнопки нижнего меню' : 'Кнопки меню'}</p>
                <button onClick={() => onAddMenuButton(selectedNode.id)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white">
                  <Plus size={12} /> Добавить
                </button>
              </div>
              <div className="space-y-1.5">
                {outgoing.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-400">Нажмите "Добавить", чтобы создать кнопку.</p>
                )}
                {outgoing.map((edge, idx) => (
                  <div key={edge.id} className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white pl-3 pr-1.5 py-1.5 hover:border-blue-200">
                    <button onClick={() => onSelectEdge(edge.id)} className="min-w-0 flex-1 text-left">
                      <p className="text-xs font-semibold text-slate-800 truncate">{edge.label || 'Без названия'}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400 truncate">{nodes.find(n => n.id === edge.target)?.data?.title || 'Целевой блок'}</p>
                    </button>
                    <div className="flex shrink-0 gap-0.5">
                      <button onClick={() => moveButton(edge.id, -1)} disabled={idx === 0} className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30">
                        <ChevronUp size={13} />
                      </button>
                      <button onClick={() => moveButton(edge.id, 1)} disabled={idx === outgoing.length - 1} className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30">
                        <ChevronDown size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {selectedNode.type === 'form' && (
          <>
            <Field label="Форма">
              <select className="builder-input" value={selectedNode.data?.form_id || ''} onChange={e => {
                const formId = Number(e.target.value) || ''
                const form = forms.find(f => f.id === formId)
                onUpdateNode(selectedNode.id, { form_id: formId, title: form?.title || selectedNode.data?.title, form_title: form?.title || '' })
              }}>
                <option value="">Выберите форму</option>
                {forms.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
              </select>
            </Field>
            {selectedForm ? (
              <button
                onClick={() => setFormEditorFormId(selectedForm.id)}
                className="inline-flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50"
              >
                <span>Настроить вопросы</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">
                  {selectedForm.questions?.length ?? 0}
                </span>
              </button>
            ) : (
              <button onClick={() => onCreateForm(selectedNode.id)} className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">
                Создать базовую форму
              </button>
            )}
          </>
        )}

        {selectedNode.type === 'jump' && (
          <Field label="Целевой блок">
            <select
              className="builder-input"
              value={selectedNode.data?.target_node_id || ''}
              onChange={e => onUpdateNode(selectedNode.id, { target_node_id: e.target.value })}
            >
              <option value="">Выберите блок...</option>
              {nodes
                .filter(n => n.id !== selectedNode.id && n.type !== 'jump')
                .map(n => (
                  <option key={n.id} value={n.id}>
                    {n.data?.title || NODE_META[n.type]?.label || n.type}
                  </option>
                ))
              }
            </select>
            <p className="mt-2 text-xs text-slate-400">
              При достижении этого блока бот продолжит выполнение с выбранного блока.
            </p>
          </Field>
        )}

        {selectedNode.type === 'link' && (
          <>
            <Field label="Текст сообщения"><textarea rows={3} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} /></Field>
            <Field label="Текст кнопки"><input className="builder-input" value={selectedNode.data?.button_text || ''} onChange={e => onUpdateNode(selectedNode.id, { button_text: e.target.value })} /></Field>
            <Field label="URL"><input className="builder-input font-mono text-xs" value={selectedNode.data?.url || ''} onChange={e => onUpdateNode(selectedNode.id, { url: e.target.value })} /></Field>
          </>
        )}

        {(selectedNode.type === 'photo' || selectedNode.type === 'file') && (
          <>
            <Field label={selectedNode.type === 'photo' ? 'URL изображения' : 'URL файла'}>
              <input className="builder-input font-mono text-xs" value={selectedNode.data?.url || ''} onChange={e => onUpdateNode(selectedNode.id, { url: e.target.value })} />
            </Field>
            <Field label="Подпись"><textarea rows={3} className="builder-input resize-none" value={selectedNode.data?.caption || ''} onChange={e => onUpdateNode(selectedNode.id, { caption: e.target.value })} /></Field>
          </>
        )}

        {selectedNode.type === 'card' && (
          <>
            <Field label="Описание"><textarea rows={4} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} /></Field>
            <Field label="Цена / подпись"><input className="builder-input" value={selectedNode.data?.price || ''} onChange={e => onUpdateNode(selectedNode.id, { price: e.target.value })} /></Field>
            <Field label="URL изображения"><input className="builder-input font-mono text-xs" value={selectedNode.data?.image_url || ''} onChange={e => onUpdateNode(selectedNode.id, { image_url: e.target.value })} /></Field>
          </>
        )}

        {selectedNode.type === 'delay' && (
          <Field label="Пауза, секунд">
            <input type="number" min="0" max="30" className="builder-input" value={selectedNode.data?.seconds || 0} onChange={e => onUpdateNode(selectedNode.id, { seconds: Number(e.target.value) || 0 })} />
          </Field>
        )}

        {selectedNode.type === 'condition' && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
            Условие смотрит последний ответ пользователя в форме. На переходах укажите "Значение для условия", например "да" или "нет". Первый переход — запасной.
          </div>
        )}

        {selectedNode.type !== 'start' && (
          <div className="flex gap-2">
            <button onClick={() => onDuplicateNode(selectedNode.id)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50">
              <Copy size={14} /> Дублировать
            </button>
            <button onClick={() => onDeleteNode(selectedNode.id)} className="builder-danger flex-1">
              <Trash2 size={14} /> Удалить
            </button>
          </div>
        )}
      </Panel>

      {formEditorForm && (
        <FormEditorModal
          form={formEditorForm}
          onClose={() => setFormEditorFormId(null)}
          onQuestionsChange={onUpdateFormQuestions}
        />
      )}
    </>
  )
}
