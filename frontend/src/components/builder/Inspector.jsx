import { useState } from 'react'
import { ArrowRight, ChevronDown, ChevronUp, Copy, MousePointer2, Plus, Trash2 } from 'lucide-react'
import { NODE_META } from './constants'
import { FormEditorModal } from './FormEditorModal'
import { useT } from '../../i18n/useT'
import { useNodeMeta } from '../../i18n/useNodeMeta'

function useConditionOperators() {
  const t = useT()
  return [
    ['equals',       t('равно', 'тең')],
    ['contains',     t('содержит', 'қамтиды')],
    ['not_empty',    t('заполнено', 'толтырылған')],
    ['empty',        t('пусто', 'бос')],
    ['greater_than', t('больше', 'үлкен')],
    ['less_than',    t('меньше', 'кіші')],
  ]
}

function getVariableOptions(forms, t) {
  return [
    { value: 'user.first_name', label: t('Имя из Telegram', 'Telegram-дан аты') },
    { value: 'user.username',   label: t('Ник из Telegram', 'Telegram-дан нік') },
    { value: 'bot.name',        label: t('Название этого бота', 'Осы боттың атауы') },
    ...forms.flatMap(form => (form.questions || []).map(q => ({
      value: `form.${q.variable_key || `field_${q.id}`}`,
      label: `${t('Ответ', 'Жауап')}: ${q.question_text}`,
    }))),
  ]
}

function VariableInsert({ variables, onInsert, t }) {
  return (
    <select className="builder-input mb-2 py-2 text-xs" value="" onChange={e => {
      if (!e.target.value) return
      onInsert(`{{${e.target.value}}}`)
      e.target.value = ''
    }}>
      <option value="">{t('Добавить данные в текст...', 'Мәтінге деректер қосу...')}</option>
      {variables.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}
    </select>
  )
}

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
  const t = useT()
  const meta = useNodeMeta(selectedNode?.type || 'text')
  const conditionOperators = useConditionOperators()
  const variables = getVariableOptions(forms, t)
  const outgoing = edges
    .filter(e => e.source === selectedNode?.id)
    .sort((a, b) => (a.data?.row ?? 0) - (b.data?.row ?? 0) || (a.data?.order ?? 0) - (b.data?.order ?? 0))
  const moveButton = (edgeId, dir) => {
    const idx = outgoing.findIndex(e => e.id === edgeId)
    const swapIdx = idx + dir
    if (swapIdx < 0 || swapIdx >= outgoing.length) return
    const a = outgoing[idx]; const b = outgoing[swapIdx]
    onUpdateEdge(a.id, { data: { ...a.data, row: b.data?.row ?? 0 } })
    onUpdateEdge(b.id, { data: { ...b.data, row: a.data?.row ?? 0 } })
  }
  const selectedForm = selectedNode?.type === 'form' ? forms.find(f => f.id === selectedNode.data?.form_id) : null

  if (selectedEdge) {
    return (
      <Panel title={t('Переход', 'Өту')} subtitle={t('Подпись кнопки или условие перехода', 'Түйме жазбасы немесе өту шарты')} icon={ArrowRight}>
        <Field label={t('Текст кнопки', 'Түйме мәтіні')}>
          <input className="builder-input" value={selectedEdge.label || ''} onChange={e => onUpdateEdge(selectedEdge.id, { label: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Ряд', 'Қатар')}>
            <input type="number" min="0" className="builder-input" value={selectedEdge.data?.row ?? 0} onChange={e => onUpdateEdge(selectedEdge.id, { data: { ...selectedEdge.data, row: Number(e.target.value) || 0 } })} />
          </Field>
          <Field label={t('Порядок', 'Тәртіп')}>
            <input type="number" min="0" className="builder-input" value={selectedEdge.data?.order ?? 0} onChange={e => onUpdateEdge(selectedEdge.id, { data: { ...selectedEdge.data, order: Number(e.target.value) || 0 } })} />
          </Field>
        </div>
        <Field label={t('Значение для условия', 'Шарт үшін мән')}>
          <input className="builder-input" placeholder={t('Например: да', 'Мысалы: иә')} value={selectedEdge.data?.condition_value || ''} onChange={e => onUpdateEdge(selectedEdge.id, { data: { ...selectedEdge.data, condition_value: e.target.value } })} />
        </Field>
        <button onClick={() => onDeleteEdge(selectedEdge.id)} className="builder-danger">
          <Trash2 size={15} /> {t('Удалить переход', 'Өтуді жою')}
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
        <p className="text-sm font-semibold text-slate-700">{t('Выберите блок', 'Блокты таңдаңыз')}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{t('Настройки блока, меню или перехода появятся здесь.', 'Блок, мәзір немесе өту параметрлері осында пайда болады.')}</p>
      </div>
    )
  }

  return (
    <>
      <Panel title={meta.label} subtitle={meta.hint} icon={meta.icon}>
        {selectedNode.type !== 'start' && (
          <Field label={t('Название блока', 'Блок атауы')}>
            <input className="builder-input" value={selectedNode.data?.title || ''} onChange={e => onUpdateNode(selectedNode.id, { title: e.target.value })} />
          </Field>
        )}

        {selectedNode.type === 'start' && (
          <Field label={t('Приветственное сообщение', 'Қош келу хабарламасы')}>
            <p className="mb-2 text-xs leading-relaxed text-slate-500">
              {t('Отправляется при команде', 'Команда кезінде жіберіледі')} <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">/start</code>.
            </p>
            <VariableInsert variables={variables} t={t} onInsert={value => onUpdateNode(selectedNode.id, { welcome_text: `${selectedNode.data?.welcome_text || ''}${value}` })} />
            <textarea rows={6} className="builder-input resize-none" placeholder={t('Добро пожаловать! 👋\n\nВыберите раздел:', 'Қош келдіңіз! 👋\n\nБөлімді таңдаңыз:')} value={selectedNode.data?.welcome_text || ''} onChange={e => onUpdateNode(selectedNode.id, { welcome_text: e.target.value })} />
          </Field>
        )}

        {selectedNode.type === 'text' && (
          <Field label={t('Сообщение', 'Хабарлама')}>
            <VariableInsert variables={variables} t={t} onInsert={value => onUpdateNode(selectedNode.id, { text: `${selectedNode.data?.text || ''}${value}` })} />
            <textarea rows={7} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} />
          </Field>
        )}

        {(selectedNode.type === 'menu' || selectedNode.type === 'reply_keyboard') && (
          <>
            <Field label={selectedNode.type === 'reply_keyboard' ? t('Текст над нижней клавиатурой', 'Төменгі пернетақта үстіндегі мәтін') : t('Текст перед кнопками', 'Түймелер алдындағы мәтін')}>
              <VariableInsert variables={variables} t={t} onInsert={value => onUpdateNode(selectedNode.id, { text: `${selectedNode.data?.text || ''}${value}` })} />
              <textarea rows={4} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} />
            </Field>
            {selectedNode.type === 'reply_keyboard' && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs leading-relaxed text-sky-900">
                {t('Эти кнопки появятся внизу Telegram, рядом с полем ввода. Переход выбирается по точному названию кнопки.', 'Бұл түймелер Telegram-ның төменгі жағында, кіріс өрісінің жанында пайда болады. Өту түйменің нақты атауымен таңдалады.')}
              </div>
            )}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="builder-label">{selectedNode.type === 'reply_keyboard' ? t('Кнопки нижнего меню', 'Төменгі мәзір түймелері') : t('Кнопки меню', 'Мәзір түймелері')}</p>
                <button onClick={() => onAddMenuButton(selectedNode.id)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white">
                  <Plus size={12} /> {t('Добавить', 'Қосу')}
                </button>
              </div>
              <div className="space-y-1.5">
                {outgoing.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-400">
                    {t('Нажмите "Добавить", чтобы создать кнопку.', '"Қосу" түймесін басып, жаңа түйме жасаңыз.')}
                  </p>
                )}
                {outgoing.map((edge, idx) => (
                  <div key={edge.id} className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white pl-3 pr-1.5 py-1.5 hover:border-blue-200">
                    <button onClick={() => onSelectEdge(edge.id)} className="min-w-0 flex-1 text-left">
                      <p className="text-xs font-semibold text-slate-800 truncate">{edge.label || t('Без названия', 'Атаусыз')}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400 truncate">{nodes.find(n => n.id === edge.target)?.data?.title || t('Целевой блок', 'Мақсатты блок')}</p>
                    </button>
                    <div className="flex shrink-0 gap-0.5">
                      <button onClick={() => moveButton(edge.id, -1)} disabled={idx === 0} className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30"><ChevronUp size={13} /></button>
                      <button onClick={() => moveButton(edge.id, 1)} disabled={idx === outgoing.length - 1} className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30"><ChevronDown size={13} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {selectedNode.type === 'form' && (
          <>
            <Field label={t('Форма', 'Форма')}>
              <select className="builder-input" value={selectedNode.data?.form_id || ''} onChange={e => {
                const formId = Number(e.target.value) || ''
                const form = forms.find(f => f.id === formId)
                onUpdateNode(selectedNode.id, { form_id: formId, title: form?.title || selectedNode.data?.title, form_title: form?.title || '' })
              }}>
                <option value="">{t('Выберите форму', 'Форманы таңдаңыз')}</option>
                {forms.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
              </select>
            </Field>
            {selectedForm ? (
              <button onClick={() => setFormEditorFormId(selectedForm.id)} className="inline-flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50">
                <span>{t('Настроить вопросы', 'Сұрақтарды баптау')}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">{selectedForm.questions?.length ?? 0}</span>
              </button>
            ) : (
              <button onClick={() => onCreateForm(selectedNode.id)} className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">
                {t('Создать базовую форму', 'Негізгі форманы жасау')}
              </button>
            )}
          </>
        )}

        {selectedNode.type === 'jump' && (
          <Field label={t('Целевой блок', 'Мақсатты блок')}>
            <select className="builder-input" value={selectedNode.data?.target_node_id || ''} onChange={e => onUpdateNode(selectedNode.id, { target_node_id: e.target.value })}>
              <option value="">{t('Выберите блок...', 'Блокты таңдаңыз...')}</option>
              {nodes.filter(n => n.id !== selectedNode.id && n.type !== 'jump').map(n => (
                <option key={n.id} value={n.id}>{n.data?.title || NODE_META[n.type]?.label || n.type}</option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-400">{t('При достижении этого блока бот продолжит выполнение с выбранного блока.', 'Бұл блокқа жеткенде бот таңдалған блоктан орындауды жалғастырады.')}</p>
          </Field>
        )}

        {selectedNode.type === 'link' && (
          <>
            <Field label={t('Текст сообщения', 'Хабарлама мәтіні')}>
              <VariableInsert variables={variables} t={t} onInsert={value => onUpdateNode(selectedNode.id, { text: `${selectedNode.data?.text || ''}${value}` })} />
              <textarea rows={3} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} />
            </Field>
            <Field label={t('Текст кнопки', 'Түйме мәтіні')}><input className="builder-input" value={selectedNode.data?.button_text || ''} onChange={e => onUpdateNode(selectedNode.id, { button_text: e.target.value })} /></Field>
            <Field label="URL"><input className="builder-input font-mono text-xs" value={selectedNode.data?.url || ''} onChange={e => onUpdateNode(selectedNode.id, { url: e.target.value })} /></Field>
          </>
        )}

        {(selectedNode.type === 'photo' || selectedNode.type === 'file') && (
          <>
            <Field label={selectedNode.type === 'photo' ? t('URL изображения', 'Кескін URL-і') : t('URL файла', 'Файл URL-і')}>
              <input className="builder-input font-mono text-xs" value={selectedNode.data?.url || ''} onChange={e => onUpdateNode(selectedNode.id, { url: e.target.value })} />
            </Field>
            <Field label={t('Подпись', 'Жазба')}>
              <VariableInsert variables={variables} t={t} onInsert={value => onUpdateNode(selectedNode.id, { caption: `${selectedNode.data?.caption || ''}${value}` })} />
              <textarea rows={3} className="builder-input resize-none" value={selectedNode.data?.caption || ''} onChange={e => onUpdateNode(selectedNode.id, { caption: e.target.value })} />
            </Field>
          </>
        )}

        {selectedNode.type === 'card' && (
          <>
            <Field label={t('Описание', 'Сипаттама')}>
              <VariableInsert variables={variables} t={t} onInsert={value => onUpdateNode(selectedNode.id, { text: `${selectedNode.data?.text || ''}${value}` })} />
              <textarea rows={4} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} />
            </Field>
            <Field label={t('Цена / подпись', 'Баға / жазба')}><input className="builder-input" value={selectedNode.data?.price || ''} onChange={e => onUpdateNode(selectedNode.id, { price: e.target.value })} /></Field>
            <Field label={t('URL изображения', 'Кескін URL-і')}><input className="builder-input font-mono text-xs" value={selectedNode.data?.image_url || ''} onChange={e => onUpdateNode(selectedNode.id, { image_url: e.target.value })} /></Field>
          </>
        )}

        {selectedNode.type === 'delay' && (
          <Field label={t('Пауза, секунд', 'Үзіліс, секунд')}>
            <input type="number" min="0" max="30" className="builder-input" value={selectedNode.data?.seconds || 0} onChange={e => onUpdateNode(selectedNode.id, { seconds: Number(e.target.value) || 0 })} />
          </Field>
        )}

        {selectedNode.type === 'condition' && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              {t('Условие проверяет переменные и переводит пользователя в выбранную ветку. Добавьте минимум два выхода из блока.', 'Шарт айнымалыларды тексереді және пайдаланушыны таңдалған тармаққа жіберді. Блоктан кемінде екі шығу қосыңыз.')}
            </div>
            {(selectedNode.data?.rules || []).map((rule, index) => (
              <div key={index} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
                <select className="builder-input py-2 text-xs" value={rule.variable || ''} onChange={e => { const rules = [...(selectedNode.data?.rules || [])]; rules[index] = { ...rule, variable: e.target.value }; onUpdateNode(selectedNode.id, { rules }) }}>
                  <option value="">{t('Что проверяем...', 'Нені тексереміз...')}</option>
                  {variables.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}
                </select>
                <select className="builder-input py-2 text-xs" value={rule.operator || 'equals'} onChange={e => { const rules = [...(selectedNode.data?.rules || [])]; rules[index] = { ...rule, operator: e.target.value }; onUpdateNode(selectedNode.id, { rules }) }}>
                  {conditionOperators.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {!['empty', 'not_empty'].includes(rule.operator) && (
                  <input className="builder-input py-2 text-xs" placeholder={t('С чем сравниваем', 'Немен салыстырамыз')} value={rule.value || ''} onChange={e => { const rules = [...(selectedNode.data?.rules || [])]; rules[index] = { ...rule, value: e.target.value }; onUpdateNode(selectedNode.id, { rules }) }} />
                )}
                <select className="builder-input py-2 text-xs" value={rule.edge_id || ''} onChange={e => { const rules = [...(selectedNode.data?.rules || [])]; rules[index] = { ...rule, edge_id: e.target.value }; onUpdateNode(selectedNode.id, { rules }) }}>
                  <option value="">{t('Куда вести...', 'Қайда апару...')}</option>
                  {outgoing.map(edge => <option key={edge.id} value={edge.id}>{edge.label || nodes.find(n => n.id === edge.target)?.data?.title || edge.id}</option>)}
                </select>
                <button onClick={() => onUpdateNode(selectedNode.id, { rules: (selectedNode.data?.rules || []).filter((_, i) => i !== index) })} className="builder-danger py-2 text-xs">
                  <Trash2 size={13} /> {t('Удалить правило', 'Ережені жою')}
                </button>
              </div>
            ))}
            <button onClick={() => onUpdateNode(selectedNode.id, { rules: [...(selectedNode.data?.rules || []), { variable: '', operator: 'equals', value: '', edge_id: '' }] })} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">
              <Plus size={14} /> {t('Добавить проверку', 'Тексеру қосу')}
            </button>
            <Field label={t('Если ничего не подошло', 'Ешнәрсе сәйкес келмесе')}>
              <select className="builder-input" value={selectedNode.data?.default_edge_id || ''} onChange={e => onUpdateNode(selectedNode.id, { default_edge_id: e.target.value })}>
                <option value="">{t('Первый переход', 'Бірінші өту')}</option>
                {outgoing.map(edge => <option key={edge.id} value={edge.id}>{edge.label || nodes.find(n => n.id === edge.target)?.data?.title || edge.id}</option>)}
              </select>
            </Field>
          </div>
        )}

        {selectedNode.type !== 'start' && (
          <div className="flex gap-2">
            <button onClick={() => onDuplicateNode(selectedNode.id)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50">
              <Copy size={14} /> {t('Дублировать', 'Көшіру')}
            </button>
            <button onClick={() => onDeleteNode(selectedNode.id)} className="builder-danger flex-1">
              <Trash2 size={14} /> {t('Удалить', 'Жою')}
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
