import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  ArrowRight,
  Bot,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  File,
  FormInput,
  GitBranch,
  Hand,
  Home,
  Image,
  Keyboard,
  LayoutGrid,
  Link as LinkIcon,
  MessageSquare,
  MousePointer2,
  PanelLeft,
  Play,
  Plus,
  Rocket,
  Send,
  Settings,
  Sparkles,
  Split,
  Timer,
  Trash2,
  Undo2,
  Redo2,
  X,
} from 'lucide-react'
import { createForm, createQuestion, getForms } from '../api/forms'
import { getScenario, publishScenario, saveScenario } from '../api/scenarios'
import { connectBot, deleteBot, disconnectBot, generateAdminCode, getBot, updateBot } from '../api/bots'
import { getLead, getLeads, updateLeadStatus } from '../api/leads'

const NODE_META = {
  start: { label: 'Старт', hint: 'Начало бота', icon: Play, accent: '#22c55e', bg: '#ecfdf5' },
  text: { label: 'Текст', hint: 'Сообщение пользователю', icon: MessageSquare, accent: '#2563eb', bg: '#eff6ff' },
  menu: { label: 'Меню', hint: 'Много кнопок и веток', icon: LayoutGrid, accent: '#10b981', bg: '#ecfdf5' },
  buttons: { label: 'Меню', hint: 'Много кнопок и веток', icon: LayoutGrid, accent: '#10b981', bg: '#ecfdf5' },
  reply_keyboard: { label: 'Нижнее меню', hint: 'Кнопки в поле ввода Telegram', icon: Keyboard, accent: '#0ea5e9', bg: '#f0f9ff' },
  form: { label: 'Форма', hint: 'Сбор заявки', icon: FormInput, accent: '#8b5cf6', bg: '#f5f3ff' },
  link: { label: 'Ссылка', hint: 'Кнопка с URL', icon: LinkIcon, accent: '#f59e0b', bg: '#fffbeb' },
  photo: { label: 'Фото', hint: 'Картинка с подписью', icon: Image, accent: '#ec4899', bg: '#fdf2f8' },
  file: { label: 'Файл', hint: 'Документ пользователю', icon: File, accent: '#0f766e', bg: '#f0fdfa' },
  card: { label: 'Карточка', hint: 'Товар или услуга', icon: Box, accent: '#7c3aed', bg: '#f5f3ff' },
  delay: { label: 'Задержка', hint: 'Пауза в сценарии', icon: Timer, accent: '#64748b', bg: '#f8fafc' },
  condition: { label: 'Условие', hint: 'Разветвление по ответу', icon: Split, accent: '#ea580c', bg: '#fff7ed' },
  end: { label: 'Финал', hint: 'Завершение ветки', icon: Check, accent: '#64748b', bg: '#f8fafc' },
}

const PALETTE = [
  { type: 'text', group: 'Базовые' },
  { type: 'menu', group: 'Базовые' },
  { type: 'reply_keyboard', group: 'Базовые' },
  { type: 'form', group: 'Базовые' },
  { type: 'card', group: 'Контент' },
  { type: 'photo', group: 'Контент' },
  { type: 'file', group: 'Контент' },
  { type: 'link', group: 'Контент' },
  { type: 'condition', group: 'Логика' },
  { type: 'delay', group: 'Логика' },
  { type: 'end', group: 'Логика' },
]

const DEFAULT_VIEWPORT = { x: 0, y: 0, zoom: 0.85 }
const defaultEdgeOptions = {
  type: 'smoothstep',
  markerEnd: { type: MarkerType.ArrowClosed, color: '#94a3b8' },
  style: { stroke: '#94a3b8', strokeWidth: 1.8 },
}

function newId(type) {
  return `${type}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`
}

function defaultData(type, forms = []) {
  const form = forms[0]
  const data = {
    start: { title: 'Старт' },
    text: { title: 'Сообщение', text: 'Напишите сообщение для пользователя.' },
    menu: { title: 'Главное меню', text: 'Выберите действие:', columns: 1 },
    buttons: { title: 'Главное меню', text: 'Выберите действие:', columns: 1 },
    reply_keyboard: { title: 'Нижнее меню', text: 'Выберите действие:', columns: 2, persistent: true },
    form: { title: form?.title || 'Форма заявки', form_id: form?.id || '', form_title: form?.title || '' },
    link: { title: 'Ссылка', text: 'Перейдите по ссылке:', button_text: 'Открыть', url: 'https://example.com' },
    photo: { title: 'Фото', url: 'https://example.com/image.jpg', caption: 'Описание изображения' },
    file: { title: 'Файл', url: 'https://example.com/file.pdf', caption: 'Документ для скачивания' },
    card: { title: 'Карточка услуги', text: 'Описание услуги или товара.', price: '', image_url: '' },
    delay: { title: 'Пауза', seconds: 2 },
    condition: { title: 'Условие', text: 'Переход зависит от последнего ответа формы.' },
    end: { title: 'Финал' },
  }
  return data[type] || data.text
}

function createNode(type, position, forms) {
  return { id: newId(type), type, position, data: defaultData(type, forms) }
}

function normalizeNode(node) {
  const type = node.type === 'buttons' ? 'menu' : (node.type || 'text')
  return { ...node, type, position: node.position || { x: 0, y: 0 }, data: { ...defaultData(type), ...(node.data || {}) } }
}

function normalizeEdge(edge) {
  const data = edge.data || {}
  const label = edge.label ?? data.label ?? ''
  return {
    ...defaultEdgeOptions,
    ...edge,
    label,
    data: { ...data, label, row: data.row ?? 0, order: data.order ?? 0 },
  }
}

function FlowNode({ id, type, data, selected }) {
  const meta = NODE_META[type] || NODE_META.text
  const Icon = meta.icon
  const preview = (() => {
    if (type === 'menu') return `${data.text || 'Меню'} · кнопок: ${data.button_count ?? ''}`
    if (type === 'reply_keyboard') return `${data.text || 'Нижнее меню'} · кнопок: ${data.button_count ?? ''}`
    if (type === 'form') return data.form_title || 'Выберите форму'
    if (type === 'link') return data.url
    if (type === 'photo' || type === 'file') return data.url
    if (type === 'card') return [data.text, data.price].filter(Boolean).join(' · ')
    if (type === 'delay') return `${data.seconds || 0} сек.`
    if (type === 'condition') return data.text
    if (type === 'end') return 'Сценарий завершится'
    return data.text || meta.hint
  })()

  return (
    <div className={`group min-w-[220px] max-w-[280px] rounded-2xl border bg-white/95 px-4 py-3 shadow-[0_18px_45px_rgba(15,23,42,0.08)] backdrop-blur transition ${selected ? 'border-blue-500 ring-4 ring-blue-100' : 'border-slate-200 hover:border-slate-300'}`}>
      {type !== 'start' && <Handle type="target" position={Position.Top} className="!h-2.5 !w-2.5 !border-2 !border-white !bg-slate-400" />}
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: meta.bg, color: meta.accent }}>
          <Icon size={17} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold leading-tight text-slate-900">{data.title || meta.label}</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">{meta.label}</p>
            </div>
            <Box size={14} className="mt-0.5 text-slate-300 opacity-0 transition group-hover:opacity-100" />
          </div>
          <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-600">{preview}</p>
        </div>
      </div>
      {type !== 'end' && <Handle type="source" position={Position.Bottom} className="!h-2.5 !w-2.5 !border-2 !border-white !bg-blue-500" />}
      {(type === 'menu' || type === 'reply_keyboard') && <Handle type="source" position={Position.Right} id={`${id}-right`} className="!h-2.5 !w-2.5 !border-2 !border-white !bg-emerald-500" />}
    </div>
  )
}

const nodeTypes = Object.fromEntries(Object.keys(NODE_META).map(type => [type, FlowNode]))

function isValidUrl(value) {
  try {
    const url = new URL(value || '')
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname)
  } catch {
    return false
  }
}

function validateScenario(nodes, edges) {
  const errors = []
  const byId = new Map(nodes.map(node => [node.id, node]))
  const starts = nodes.filter(node => node.type === 'start')
  const outgoing = new Map()
  edges.forEach(edge => {
    if (!outgoing.has(edge.source)) outgoing.set(edge.source, [])
    outgoing.get(edge.source).push(edge)
  })

  if (starts.length !== 1) errors.push('В сценарии должен быть ровно один блок Старт.')
  if (starts[0]) {
    const seen = new Set()
    const stack = [starts[0].id]
    while (stack.length) {
      const current = stack.pop()
      if (seen.has(current)) continue
      seen.add(current)
      ;(outgoing.get(current) || []).forEach(edge => byId.has(edge.target) && stack.push(edge.target))
    }
    if (nodes.some(node => !seen.has(node.id))) errors.push('Есть блоки без пути от Старт.')
  }

  nodes.forEach(node => {
    if (node.type === 'text' && !String(node.data?.text || '').trim()) errors.push('У текстового блока должен быть текст.')
    if (node.type === 'menu' || node.type === 'reply_keyboard') {
      const nodeEdges = outgoing.get(node.id) || []
      if (!nodeEdges.length) errors.push(node.type === 'reply_keyboard' ? 'У нижнего меню должна быть хотя бы одна кнопка.' : 'У меню должен быть хотя бы один переход.')
      if (nodeEdges.some(edge => !String(edge.label || edge.data?.label || '').trim())) errors.push(node.type === 'reply_keyboard' ? 'Подпишите все кнопки нижнего меню.' : 'Подпишите все кнопки в меню.')
    }
    if (node.type === 'form' && !node.data?.form_id) errors.push('В блоке формы выберите форму.')
    if (node.type === 'link' && !isValidUrl(node.data?.url)) errors.push('У блока ссылки должен быть корректный URL.')
    if ((node.type === 'photo' || node.type === 'file') && !isValidUrl(node.data?.url)) errors.push('У медиа-блоков должна быть корректная ссылка на файл.')
    if (node.type === 'condition' && (outgoing.get(node.id) || []).length < 2) errors.push('У условия должно быть минимум два выхода.')
  })
  return [...new Set(errors)]
}

function PaletteItem({ type, onAdd }) {
  const meta = NODE_META[type]
  const Icon = meta.icon
  return (
    <button
      draggable
      onDragStart={event => {
        event.dataTransfer.setData('application/reactflow', type)
        event.dataTransfer.effectAllowed = 'move'
      }}
      onClick={() => onAdd(type)}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: meta.bg, color: meta.accent }}>
        <Icon size={16} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight text-slate-900">{meta.label}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{meta.hint}</span>
      </span>
    </button>
  )
}

function PresetCard({ title, desc, onClick }) {
  return (
    <button onClick={onClick} className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-200 hover:shadow-md">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        <Sparkles size={17} />
      </div>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{desc}</p>
    </button>
  )
}

function Field({ label, children }) {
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

function Inspector(props) {
  const {
    selectedNode,
    selectedEdge,
    forms,
    nodes,
    edges,
    onUpdateNode,
    onUpdateEdge,
    onDeleteNode,
    onDeleteEdge,
    onCreateForm,
    onAddMenuButton,
  } = props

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
          <Trash2 size={15} />
          Удалить переход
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
  const outgoing = edges.filter(edge => edge.source === selectedNode.id).sort((a, b) => (a.data?.row ?? 0) - (b.data?.row ?? 0) || (a.data?.order ?? 0) - (b.data?.order ?? 0))

  return (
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
              Эти кнопки появятся внизу Telegram, рядом с полем ввода. Нажатие такой кнопки отправляет текст от имени пользователя, поэтому переход выбирается по точному названию кнопки.
            </div>
          )}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="builder-label">{selectedNode.type === 'reply_keyboard' ? 'Кнопки нижнего меню' : 'Кнопки меню'}</p>
              <button onClick={() => onAddMenuButton(selectedNode.id)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white">
                <Plus size={12} />
                Добавить
              </button>
            </div>
            <div className="space-y-2">
              {outgoing.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-400">Нажмите “Добавить”, чтобы создать кнопку и следующий блок.</p>}
              {outgoing.map(edge => (
                <button key={edge.id} onClick={() => props.onSelectEdge(edge.id)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-blue-200">
                  <p className="text-xs font-semibold text-slate-800">{edge.label || 'Без названия'}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Ряд {edge.data?.row ?? 0} · {nodes.find(node => node.id === edge.target)?.data?.title || 'Целевой блок'}</p>
                </button>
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
              const form = forms.find(item => item.id === formId)
              onUpdateNode(selectedNode.id, { form_id: formId, title: form?.title || selectedNode.data?.title, form_title: form?.title || '' })
            }}>
              <option value="">Выберите форму</option>
              {forms.map(form => <option key={form.id} value={form.id}>{form.title}</option>)}
            </select>
          </Field>
          <button onClick={() => onCreateForm(selectedNode.id)} className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">
            Создать базовую форму
          </button>
        </>
      )}

      {selectedNode.type === 'link' && (
        <>
          <Field label="Текст сообщения"><textarea rows={3} className="builder-input resize-none" value={selectedNode.data?.text || ''} onChange={e => onUpdateNode(selectedNode.id, { text: e.target.value })} /></Field>
          <Field label="Текст кнопки"><input className="builder-input" value={selectedNode.data?.button_text || ''} onChange={e => onUpdateNode(selectedNode.id, { button_text: e.target.value })} /></Field>
          <Field label="URL"><input className="builder-input font-mono text-xs" value={selectedNode.data?.url || ''} onChange={e => onUpdateNode(selectedNode.id, { url: e.target.value })} /></Field>
        </>
      )}

      {selectedNode.type === 'photo' && (
        <>
          <Field label="URL изображения"><input className="builder-input font-mono text-xs" value={selectedNode.data?.url || ''} onChange={e => onUpdateNode(selectedNode.id, { url: e.target.value })} /></Field>
          <Field label="Подпись"><textarea rows={3} className="builder-input resize-none" value={selectedNode.data?.caption || ''} onChange={e => onUpdateNode(selectedNode.id, { caption: e.target.value })} /></Field>
        </>
      )}

      {selectedNode.type === 'file' && (
        <>
          <Field label="URL файла"><input className="builder-input font-mono text-xs" value={selectedNode.data?.url || ''} onChange={e => onUpdateNode(selectedNode.id, { url: e.target.value })} /></Field>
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
          Условие смотрит последний ответ пользователя в форме. На переходах укажите “Значение для условия”, например “да” или “нет”. Первый переход используется как запасной.
        </div>
      )}

      {selectedNode.type !== 'start' && (
        <button onClick={() => onDeleteNode(selectedNode.id)} className="builder-danger">
          <Trash2 size={15} />
          Удалить блок
        </button>
      )}
    </Panel>
  )
}

const LEAD_STATUSES = {
  new: { label: 'Новая', className: 'bg-blue-50 text-blue-700 border-blue-100' },
  in_progress: { label: 'В работе', className: 'bg-amber-50 text-amber-700 border-amber-100' },
  completed: { label: 'Выполнена', className: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
  cancelled: { label: 'Отменена', className: 'bg-slate-50 text-slate-500 border-slate-100' },
}

function BuilderModal({ title, subtitle, icon: Icon, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/28 p-6 backdrop-blur-sm">
      <div className={`builder-modal-panel flex max-h-[86vh] w-full flex-col overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Icon size={19} />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-950">{title}</h2>
              <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-50 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  )
}

function LeadsModal({ botId, onClose }) {
  const [leads, setLeads] = useState([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [activeLead, setActiveLead] = useState(null)
  const [comment, setComment] = useState('')

  useEffect(() => {
    setLoading(true)
    getLeads(botId, status).then(setLeads).finally(() => setLoading(false))
  }, [botId, status])

  const openLead = async (leadId) => setActiveLead(await getLead(leadId))
  const changeStatus = async (leadId, nextStatus) => {
    await updateLeadStatus(leadId, nextStatus, comment)
    setLeads(items => items.map(item => item.id === leadId ? { ...item, status: nextStatus } : item))
    setActiveLead(lead => lead?.id === leadId ? { ...lead, status: nextStatus } : lead)
  }

  const filters = [
    ['', 'Все'],
    ['new', 'Новые'],
    ['in_progress', 'В работе'],
    ['completed', 'Выполнены'],
    ['cancelled', 'Отменены'],
  ]

  return (
    <BuilderModal title="Заявки" subtitle="Все обращения, которые пришли из Telegram-бота" icon={ClipboardList} onClose={onClose} wide>
      <div className="mb-5 flex flex-wrap gap-2">
        {filters.map(([value, label]) => (
          <button key={value} onClick={() => setStatus(value)} className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${status === value ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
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
                <tr><th className="px-4 py-3">Дата</th><th className="px-4 py-3">Клиент</th><th className="px-4 py-3">Статус</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map(lead => {
                  const cfg = LEAD_STATUSES[lead.status] || LEAD_STATUSES.new
                  return (
                    <tr key={lead.id} className="transition hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm text-slate-500">{new Date(lead.created_at).toLocaleString('ru')}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-slate-900">{lead.telegram_name || lead.telegram_first_name || 'Без имени'}<p className="text-xs font-normal text-slate-400">{lead.telegram_username ? `@${lead.telegram_username}` : 'username не указан'}</p></td>
                      <td className="px-4 py-3"><span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${cfg.className}`}>{cfg.label}</span></td>
                      <td className="px-4 py-3 text-right"><button onClick={() => openLead(lead.id)} className="text-sm font-semibold text-blue-600 hover:text-blue-700">Открыть</button></td>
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
                  {(activeLead.answers || []).map((answer, index) => (
                    <div key={index} className="rounded-2xl bg-white p-3">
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
                <div><p className="text-sm font-semibold text-slate-700">Выберите заявку</p><p className="mt-1 text-xs text-slate-400">Детали и статус откроются здесь.</p></div>
              </div>
            )}
          </div>
        </div>
      )}
    </BuilderModal>
  )
}

function ConnectModal({ botId, bot, setBot, onClose }) {
  const [token, setToken] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  const [adminCode, setAdminCode] = useState(null)

  const refreshBot = async () => setBot(await getBot(botId))
  const connect = async () => {
    if (!token.trim()) return
    setConnecting(true); setError('')
    try {
      await connectBot(botId, token.trim())
      await refreshBot()
      setToken('')
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось подключить бота. Проверьте токен и webhook URL.')
    } finally {
      setConnecting(false)
    }
  }

  const disconnect = async () => {
    await disconnectBot(botId)
    await refreshBot()
  }

  const makeAdminCode = async () => setAdminCode((await generateAdminCode(botId)).code)

  return (
    <BuilderModal title="Telegram" subtitle="Подключение webhook, токена и уведомлений" icon={Send} onClose={onClose}>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-bold text-slate-950">Статус подключения</p>
          <div className={`mt-4 rounded-2xl border p-4 ${bot?.is_active ? 'border-emerald-100 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
            <p className={`text-sm font-bold ${bot?.is_active ? 'text-emerald-700' : 'text-slate-600'}`}>{bot?.is_active ? 'Бот подключен' : 'Бот не подключен'}</p>
            <p className="mt-1 text-sm text-slate-500">{bot?.telegram_username ? `@${bot.telegram_username}` : 'Добавьте токен из BotFather'}</p>
          </div>
          {bot?.is_active ? (
            <button onClick={disconnect} className="mt-4 w-full rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100">Отключить Telegram</button>
          ) : (
            <div className="mt-4 space-y-3">
              {error && <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}
              <input className="builder-input font-mono text-xs" value={token} onChange={e => setToken(e.target.value)} placeholder="123456789:ABCdefGHI..." />
              <button onClick={connect} disabled={connecting || !token.trim()} className="builder-publish w-full disabled:opacity-50">{connecting ? 'Подключаем...' : 'Подключить'}</button>
            </div>
          )}
        </div>
        <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
          <p className="text-sm font-bold text-slate-950">Уведомления о заявках</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">Сгенерируйте код и отправьте команду в вашего бота, чтобы получать новые заявки в Telegram.</p>
          <button onClick={makeAdminCode} disabled={!bot?.is_active} className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50">Получить код привязки</button>
          {adminCode && <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-center"><p className="text-3xl font-black tracking-widest text-blue-700">{adminCode}</p><p className="mt-2 text-xs text-blue-700">Отправьте <span className="font-mono font-bold">/admin {adminCode}</span> вашему боту</p></div>}
        </div>
      </div>
    </BuilderModal>
  )
}

function SettingsModal({ botId, bot, setBot, onClose, onDeleted }) {
  const [form, setForm] = useState({ name: bot?.name || '', description: bot?.description || '', welcome_text: bot?.welcome_text || '' })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')

  const save = async (event) => {
    event.preventDefault()
    setSaving(true); setError(''); setSaved(false)
    try {
      const updated = await updateBot(botId, form)
      setBot(updated)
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
        <Field label="Название бота"><input className="builder-input" value={form.name} onChange={e => setForm(value => ({ ...value, name: e.target.value }))} /></Field>
        <Field label="Описание"><textarea rows={3} className="builder-input resize-none" value={form.description} onChange={e => setForm(value => ({ ...value, description: e.target.value }))} /></Field>
        <Field label="Приветствие старой логики"><textarea rows={4} className="builder-input resize-none" value={form.welcome_text} onChange={e => setForm(value => ({ ...value, welcome_text: e.target.value }))} /></Field>
        <button disabled={saving} className="builder-publish w-full disabled:opacity-50">{saving ? 'Сохраняем...' : 'Сохранить настройки'}</button>
      </form>
      <div className="mt-5 rounded-3xl border border-red-100 bg-red-50 p-5">
        <p className="text-sm font-bold text-red-700">Удаление бота</p>
        <p className="mt-2 text-sm leading-relaxed text-red-600/80">Будут удалены сценарии, формы, заявки и подключение Telegram. Это действие нельзя отменить.</p>
        {!confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} className="mt-4 w-full rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100">Удалить бота</button>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => setConfirmDelete(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600">Отмена</button>
            <button onClick={remove} className="rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white">Удалить</button>
          </div>
        )}
      </div>
    </BuilderModal>
  )
}

function BuilderCanvas() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { bot, setBot } = useOutletContext()
  const reactFlow = useReactFlow()
  const [nodes, setNodes] = useState([])
  const [edges, setEdges] = useState([])
  const [forms, setForms] = useState([])
  const [loading, setLoading] = useState(true)
  const [paletteTab, setPaletteTab] = useState('elements')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [saveState, setSaveState] = useState('saved')
  const [publishErrors, setPublishErrors] = useState([])
  const [notice, setNotice] = useState(null)
  const [publishedAt, setPublishedAt] = useState(null)
  const [selected, setSelected] = useState(null)
  const [activeModal, setActiveModal] = useState(null)
  const [history, setHistory] = useState([])
  const [future, setFuture] = useState([])
  const booted = useRef(false)
  const historyLock = useRef(false)

  const selectedNode = selected?.type === 'node' ? nodes.find(node => node.id === selected.id) : null
  const selectedEdge = selected?.type === 'edge' ? edges.find(edge => edge.id === selected.id) : null
  const validationErrors = useMemo(() => validateScenario(nodes, edges), [nodes, edges])
  const topNav = useMemo(() => [
    { label: 'Редактор', icon: PanelLeft, active: !activeModal, onClick: () => { setActiveModal(null); setSearchParams({}) } },
    { label: 'Заявки', icon: ClipboardList, active: activeModal === 'leads', onClick: () => { setActiveModal('leads'); setSearchParams({ panel: 'leads' }) } },
    { label: 'Telegram', icon: Send, active: activeModal === 'connect', onClick: () => { setActiveModal('connect'); setSearchParams({ panel: 'connect' }) } },
    { label: 'Настройки', icon: Settings, active: activeModal === 'settings', onClick: () => { setActiveModal('settings'); setSearchParams({ panel: 'settings' }) } },
  ], [activeModal, setSearchParams])

  const pushHistory = useCallback((prevNodes, prevEdges) => {
    if (historyLock.current || !booted.current) return
    setHistory(items => [...items.slice(-39), { nodes: prevNodes, edges: prevEdges }])
    setFuture([])
  }, [])

  const updateNodes = useCallback((updater) => {
    setNodes(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      if (next !== prev) pushHistory(prev, edges)
      return next
    })
  }, [edges, pushHistory])

  const updateEdges = useCallback((updater) => {
    setEdges(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      if (next !== prev) pushHistory(nodes, prev)
      return next
    })
  }, [nodes, pushHistory])

  useEffect(() => {
    Promise.all([getScenario(id), getForms(id)]).then(([scenario, loadedForms]) => {
      setForms(loadedForms)
      setNodes((scenario.nodes || []).map(normalizeNode))
      setEdges((scenario.edges || []).map(normalizeEdge))
      setPublishedAt(scenario.published_at)
      setTimeout(() => {
        reactFlow.setViewport(scenario.viewport || DEFAULT_VIEWPORT)
        booted.current = true
      }, 0)
    }).finally(() => setLoading(false))
  }, [id, reactFlow])

  useEffect(() => {
    const panel = searchParams.get('panel')
    if (['leads', 'connect', 'settings'].includes(panel)) setActiveModal(panel)
  }, [searchParams])

  useEffect(() => {
    if (!booted.current) return
    setSaveState('saving')
    const timer = setTimeout(async () => {
      try {
        await saveScenario(id, { nodes, edges, viewport: reactFlow.getViewport() })
        setSaveState('saved')
      } catch {
        setSaveState('error')
      }
    }, 700)
    return () => clearTimeout(timer)
  }, [id, nodes, edges, reactFlow])

  const onNodesChange = useCallback(changes => updateNodes(prev => applyNodeChanges(changes, prev)), [updateNodes])
  const onEdgesChange = useCallback(changes => updateEdges(prev => applyEdgeChanges(changes, prev).map(normalizeEdge)), [updateEdges])

  const onConnect = useCallback(connection => {
    const sameSource = edges.filter(edge => edge.source === connection.source)
    const edge = normalizeEdge({ ...connection, id: newId('edge'), label: 'Кнопка', data: { label: 'Кнопка', row: sameSource.length, order: 0 } })
    updateEdges(prev => addEdge(edge, prev).map(normalizeEdge))
  }, [edges, updateEdges])

  const addNode = useCallback((type, position) => {
    const pos = position || reactFlow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    updateNodes(prev => [...prev, createNode(type, pos, forms)])
    setPaletteOpen(false)
  }, [forms, reactFlow, updateNodes])

  const onDrop = useCallback(event => {
    event.preventDefault()
    const type = event.dataTransfer.getData('application/reactflow')
    if (type) addNode(type, reactFlow.screenToFlowPosition({ x: event.clientX, y: event.clientY }))
  }, [addNode, reactFlow])

  const updateNodeData = useCallback((nodeId, patch) => {
    updateNodes(prev => prev.map(node => node.id === nodeId ? { ...node, data: { ...node.data, ...patch } } : node))
  }, [updateNodes])

  const updateEdgeData = useCallback((edgeId, patch) => {
    updateEdges(prev => prev.map(edge => edge.id === edgeId ? normalizeEdge({ ...edge, ...patch, data: { ...(edge.data || {}), ...(patch.data || {}), label: patch.label ?? patch.data?.label ?? edge.data?.label } }) : edge))
  }, [updateEdges])

  const deleteNode = useCallback((nodeId) => {
    updateNodes(prev => prev.filter(node => node.id !== nodeId))
    updateEdges(prev => prev.filter(edge => edge.source !== nodeId && edge.target !== nodeId))
    setSelected(null)
  }, [updateEdges, updateNodes])

  const deleteEdge = useCallback((edgeId) => {
    updateEdges(prev => prev.filter(edge => edge.id !== edgeId))
    setSelected(null)
  }, [updateEdges])

  const addMenuButton = useCallback((menuId) => {
    const menu = nodes.find(node => node.id === menuId)
    const count = edges.filter(edge => edge.source === menuId).length
    const target = createNode('text', { x: (menu?.position?.x || 0) + 340, y: (menu?.position?.y || 0) + count * 150 }, forms)
    target.data.title = `Ответ ${count + 1}`
    target.data.text = 'Текст ответа для этой кнопки.'
    const edge = normalizeEdge({ id: newId('edge'), source: menuId, target: target.id, label: `Кнопка ${count + 1}`, data: { label: `Кнопка ${count + 1}`, row: count, order: 0 } })
    pushHistory(nodes, edges)
    setNodes(prev => [...prev, target])
    setEdges(prev => [...prev, edge])
  }, [edges, forms, nodes, pushHistory])

  const createDefaultForm = useCallback(async (nodeId) => {
    const form = await createForm(id, {
      title: 'Форма заявки',
      intro_message: 'Оставьте данные, и мы свяжемся с вами.',
      success_message: 'Спасибо! Мы свяжемся с вами в ближайшее время.',
    })
    const question = await createQuestion(form.id, {
      question_text: 'Как с вами связаться?',
      question_type: 'text',
      required: true,
      sort_order: 0,
    })
    const fullForm = { ...form, questions: [question] }
    setForms(prev => [...prev, fullForm])
    updateNodeData(nodeId, { form_id: form.id, title: form.title, form_title: form.title })
  }, [id, updateNodeData])

  const applyPreset = useCallback((preset) => {
    const formId = forms[0]?.id || ''
    const start = { id: 'start', type: 'start', position: { x: -120, y: 40 }, data: { title: 'Старт' } }
    const welcome = { id: newId('text'), type: 'text', position: { x: -120, y: 190 }, data: { title: 'Приветствие', text: 'Привет! Добро пожаловать. Выберите, что вас интересует:' } }
    const menu = { id: newId('menu'), type: 'menu', position: { x: -120, y: 360 }, data: { title: 'Главное меню', text: 'Выберите раздел:', columns: 1 } }
    let presetNodes = [start, welcome, menu]
    let presetEdges = [
      normalizeEdge({ id: newId('edge'), source: start.id, target: welcome.id, label: '' }),
      normalizeEdge({ id: newId('edge'), source: welcome.id, target: menu.id, label: '' }),
    ]

    if (preset === 'catalog') {
      const card1 = { id: newId('card'), type: 'card', position: { x: -480, y: 560 }, data: { title: 'Услуга 1', text: 'Описание первой услуги.', price: 'от 10 000 ₸', image_url: '' } }
      const card2 = { id: newId('card'), type: 'card', position: { x: -120, y: 560 }, data: { title: 'Услуга 2', text: 'Описание второй услуги.', price: 'от 15 000 ₸', image_url: '' } }
      const form = { id: newId('form'), type: 'form', position: { x: 240, y: 560 }, data: { title: 'Записаться', form_id: formId, form_title: forms[0]?.title || '' } }
      presetNodes = [...presetNodes, card1, card2, form]
      presetEdges = [...presetEdges,
        normalizeEdge({ id: newId('edge'), source: menu.id, target: card1.id, label: 'Услуга 1', data: { label: 'Услуга 1', row: 0, order: 0 } }),
        normalizeEdge({ id: newId('edge'), source: menu.id, target: card2.id, label: 'Услуга 2', data: { label: 'Услуга 2', row: 1, order: 0 } }),
        normalizeEdge({ id: newId('edge'), source: menu.id, target: form.id, label: 'Записаться', data: { label: 'Записаться', row: 2, order: 0 } }),
      ]
    } else {
      const form = { id: newId('form'), type: 'form', position: { x: -280, y: 560 }, data: { title: 'Форма заявки', form_id: formId, form_title: forms[0]?.title || '' } }
      const contacts = { id: newId('text'), type: 'text', position: { x: 80, y: 560 }, data: { title: 'Контакты', text: 'Наши контакты:\n+7 777 123 45 67\nул. Абая 123' } }
      const end = { id: newId('end'), type: 'end', position: { x: -100, y: 760 }, data: { title: 'Финал' } }
      presetNodes = [...presetNodes, form, contacts, end]
      presetEdges = [...presetEdges,
        normalizeEdge({ id: newId('edge'), source: menu.id, target: form.id, label: 'Оставить заявку', data: { label: 'Оставить заявку', row: 0, order: 0 } }),
        normalizeEdge({ id: newId('edge'), source: menu.id, target: contacts.id, label: 'Контакты', data: { label: 'Контакты', row: 1, order: 0 } }),
        normalizeEdge({ id: newId('edge'), source: form.id, target: end.id, label: '' }),
        normalizeEdge({ id: newId('edge'), source: contacts.id, target: end.id, label: '' }),
      ]
    }

    pushHistory(nodes, edges)
    setNodes(presetNodes)
    setEdges(presetEdges)
    setSelected(null)
    setPaletteOpen(false)
    setTimeout(() => reactFlow.fitView({ padding: 0.2 }), 0)
  }, [edges, forms, nodes, pushHistory, reactFlow])

  const undo = useCallback(() => {
    setHistory(prev => {
      const last = prev.at(-1)
      if (!last) return prev
      historyLock.current = true
      setFuture(items => [{ nodes, edges }, ...items])
      setNodes(last.nodes)
      setEdges(last.edges)
      setTimeout(() => { historyLock.current = false }, 0)
      return prev.slice(0, -1)
    })
  }, [edges, nodes])

  const redo = useCallback(() => {
    setFuture(prev => {
      const next = prev[0]
      if (!next) return prev
      historyLock.current = true
      setHistory(items => [...items, { nodes, edges }])
      setNodes(next.nodes)
      setEdges(next.edges)
      setTimeout(() => { historyLock.current = false }, 0)
      return prev.slice(1)
    })
  }, [edges, nodes])

  const publish = useCallback(async () => {
    const errors = validateScenario(nodes, edges)
    setPublishErrors(errors)
    if (errors.length) {
      setNotice({ type: 'error', title: 'Сценарий не опубликован', text: errors[0] })
      return
    }
    try {
      await saveScenario(id, { nodes, edges, viewport: reactFlow.getViewport() })
      const result = await publishScenario(id)
      setPublishedAt(result.published_at)
      setPublishErrors([])
      setNotice({ type: 'success', title: 'Сценарий опубликован', text: 'Изменения уже работают в Telegram-боте.' })
    } catch (err) {
      const detail = err.response?.data?.detail
      const errors = Array.isArray(detail) ? detail : [detail || 'Не удалось опубликовать сценарий.']
      setPublishErrors(errors)
      setNotice({ type: 'error', title: 'Не удалось опубликовать', text: errors[0] })
    }
  }, [edges, id, nodes, reactFlow])

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-[80] flex min-h-0 flex-col bg-[#f7f9fc] text-slate-900">
      <div className="relative z-40 flex h-[68px] shrink-0 items-center justify-between border-b border-slate-200 bg-white/92 px-5 shadow-sm backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <button onClick={() => setPaletteOpen(value => !value)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50">
            <PanelLeft size={17} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-950">{bot?.name || 'Мой бот'}</h1>
              <ChevronDown size={14} className="text-slate-400" />
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${saveState === 'error' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {saveState === 'saving' ? 'Черновик сохраняется' : saveState === 'error' ? 'Ошибка сохранения' : 'Черновик сохранён'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">{publishedAt ? `Опубликовано: ${new Date(publishedAt).toLocaleString('ru')}` : 'Сценарий еще не опубликован'}</p>
          </div>
          <div className="ml-2 hidden items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 xl:flex">
            {topNav.map(item => {
              const Icon = item.icon
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-all duration-200 ${item.active ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:bg-white hover:text-slate-800 hover:shadow-sm'}`}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/dashboard')} className="builder-top-btn"><Home size={15} /> Все боты</button>
          <button onClick={undo} disabled={!history.length} className="builder-icon-btn"><Undo2 size={16} /></button>
          <button onClick={redo} disabled={!future.length} className="builder-icon-btn"><Redo2 size={16} /></button>
          <button onClick={() => reactFlow.fitView({ padding: 0.2 })} className="builder-top-btn"><Hand size={15} /> В центр</button>
          <button onClick={publish} className="builder-publish"><Rocket size={15} /> Опубликовать</button>
        </div>
      </div>

      <div className="relative hidden flex-1 min-h-0 overflow-hidden lg:block">
        {notice && (
          <div className="builder-toast fixed right-5 top-20 z-50 w-[360px] rounded-2xl border bg-white p-4 shadow-2xl shadow-slate-900/12">
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${notice.type === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                {notice.type === 'success' ? <Check size={18} /> : <X size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900">{notice.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{notice.text}</p>
              </div>
              <button onClick={() => setNotice(null)} className="text-slate-300 transition hover:text-slate-500">
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        <button
          onClick={() => setPaletteOpen(value => !value)}
          className={`builder-drawer-tab ${paletteOpen ? 'translate-x-[334px]' : 'translate-x-0'}`}
          title={paletteOpen ? 'Скрыть блоки' : 'Открыть блоки'}
        >
          {paletteOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold uppercase tracking-[0.18em]">Блоки</span>
        </button>

        <aside className={`absolute bottom-5 left-5 top-5 z-30 flex w-[324px] shrink-0 flex-col overflow-hidden rounded-[26px] border border-slate-200 bg-white/96 shadow-2xl shadow-slate-900/15 backdrop-blur-xl transition-all duration-300 ease-out ${paletteOpen ? 'translate-x-0 opacity-100' : '-translate-x-[360px] opacity-0 pointer-events-none'}`}>
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-bold text-slate-950">Блоки и шаблоны</p>
              <p className="text-xs text-slate-400">Добавляйте элементы на холст</p>
            </div>
            <button onClick={() => setPaletteOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600">
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1 border-b border-slate-100 px-4 pt-3">
            {[
              ['elements', 'Элементы'],
              ['templates', 'Шаблоны'],
            ].map(([tab, label]) => (
              <button key={tab} onClick={() => setPaletteTab(tab)} className={`rounded-t-xl border-b-2 py-3 text-sm font-semibold transition ${paletteTab === tab ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {paletteTab === 'elements' ? (
              <div className="space-y-5">
                {['Базовые', 'Контент', 'Логика'].map(group => (
                  <div key={group}>
                    <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-400">{group}</p>
                    <div className="space-y-2">
                      {PALETTE.filter(item => item.group === group).map(item => <PaletteItem key={item.type} type={item.type} onAdd={addNode} />)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <PresetCard title="Заявка + контакты" desc="Приветствие, меню, заявка, контакты и финал." onClick={() => applyPreset('lead')} />
                <PresetCard title="Каталог услуг" desc="Меню с карточками услуг и записью." onClick={() => applyPreset('catalog')} />
              </div>
            )}
          </div>
        </aside>

        <main className="absolute inset-0" onDrop={onDrop} onDragOver={event => event.preventDefault()}>
          {(publishErrors.length > 0 || validationErrors.length > 0) && (
            <div className="builder-validation absolute left-5 top-5 z-20 max-w-md rounded-2xl border border-amber-200 bg-white/95 p-4 shadow-xl backdrop-blur">
              <div className="mb-2 flex items-center justify-between gap-4">
                <p className="text-sm font-bold text-slate-900">Проверка сценария</p>
                <button onClick={() => setPublishErrors([])} className="text-slate-400 hover:text-slate-600"><X size={16} /></button>
              </div>
              <ul className="space-y-1 text-xs leading-relaxed text-slate-600">
                {(publishErrors.length ? publishErrors : validationErrors).slice(0, 6).map(error => <li key={error}>• {error}</li>)}
              </ul>
            </div>
          )}

          <ReactFlow
            nodes={nodes.map(node => (node.type === 'menu' || node.type === 'reply_keyboard') ? { ...node, data: { ...node.data, button_count: edges.filter(edge => edge.source === node.id).length } } : node)}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelected({ type: 'node', id: node.id })}
            onEdgeClick={(_, edge) => setSelected({ type: 'edge', id: edge.id })}
            onPaneClick={() => setSelected(null)}
            defaultEdgeOptions={defaultEdgeOptions}
            fitView
            proOptions={{ hideAttribution: true }}
            className="builder-flow"
          >
            <Background color="#d7deea" gap={22} size={1.2} />
            <Controls position="left-center" />
            <MiniMap position="bottom-right" pannable zoomable nodeStrokeWidth={3} maskColor="rgba(248,250,252,0.75)" />
          </ReactFlow>
        </main>

        {(selectedNode || selectedEdge) && <aside className="builder-inspector-panel absolute bottom-5 right-5 top-5 z-30 w-[410px] shrink-0 overflow-hidden rounded-[26px] border border-slate-200 bg-white/96 shadow-2xl shadow-slate-900/15 backdrop-blur-xl">
          <button onClick={() => setSelected(null)} className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600">
            <X size={16} />
          </button>
          <Inspector
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            forms={forms}
            nodes={nodes}
            edges={edges}
            onUpdateNode={updateNodeData}
            onUpdateEdge={updateEdgeData}
            onDeleteNode={deleteNode}
            onDeleteEdge={deleteEdge}
            onCreateForm={createDefaultForm}
            onAddMenuButton={addMenuButton}
            onSelectEdge={(edgeId) => setSelected({ type: 'edge', id: edgeId })}
          />
        </aside>}

        {activeModal === 'leads' && <LeadsModal botId={id} onClose={() => { setActiveModal(null); setSearchParams({}) }} />}
        {activeModal === 'connect' && <ConnectModal botId={id} bot={bot} setBot={setBot} onClose={() => { setActiveModal(null); setSearchParams({}) }} />}
        {activeModal === 'settings' && <SettingsModal botId={id} bot={bot} setBot={setBot} onClose={() => { setActiveModal(null); setSearchParams({}) }} onDeleted={() => navigate('/dashboard')} />}
      </div>

      <div className="flex flex-1 items-center justify-center px-6 text-center lg:hidden">
        <div className="max-w-sm">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 text-blue-600">
            <Bot size={28} />
          </div>
          <h2 className="text-lg font-bold text-slate-950">Откройте конструктор на компьютере</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">Графовый редактор требует большого экрана для работы с блоками, связями и настройками.</p>
        </div>
      </div>
    </div>
  )
}

export default function BuilderPage() {
  return (
    <ReactFlowProvider>
      <BuilderCanvas />
    </ReactFlowProvider>
  )
}
