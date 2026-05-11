import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import {
  ReactFlow, ReactFlowProvider,
  Background, Controls, MiniMap,
  addEdge, applyEdgeChanges, applyNodeChanges,
  useReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  Bot, Check, ChevronDown, ClipboardList,
  Hand, Home, PanelLeft, Rocket, Send, Settings,
  Undo2, Redo2, X,
} from 'lucide-react'
import { createForm, createQuestion, getForms } from '../api/forms'
import { getScenario, publishScenario, saveScenario } from '../api/scenarios'

import { DEFAULT_VIEWPORT, defaultEdgeOptions } from '../components/builder/constants'
import { createNode, newId, normalizeEdge, normalizeNode, validateScenario } from '../components/builder/utils'
import { nodeTypes } from '../components/builder/FlowNode'
import { Inspector } from '../components/builder/Inspector'
import { PalettePanel } from '../components/builder/PalettePanel'
import { LeadsModal } from '../components/builder/LeadsModal'
import { ConnectModal } from '../components/builder/ConnectModal'
import { SettingsModal } from '../components/builder/SettingsModal'

// ─── Preset builder ──────────────────────────────────────────────────────────

function buildPreset(preset, forms) {
  const formId = forms[0]?.id || ''
  const formTitle = forms[0]?.title || ''
  const start   = { id: 'start',         type: 'start', position: { x: -120, y:  40 }, data: { title: 'Старт' } }
  const welcome = { id: newId('text'),    type: 'text',  position: { x: -120, y: 190 }, data: { title: 'Приветствие', text: 'Привет! Добро пожаловать. Выберите, что вас интересует:' } }
  const menu    = { id: newId('menu'),    type: 'menu',  position: { x: -120, y: 360 }, data: { title: 'Главное меню', text: 'Выберите раздел:', columns: 1 } }

  const baseEdges = [
    normalizeEdge({ id: newId('edge'), source: start.id,   target: welcome.id, label: '' }),
    normalizeEdge({ id: newId('edge'), source: welcome.id, target: menu.id,    label: '' }),
  ]

  if (preset === 'catalog') {
    const card1 = { id: newId('card'), type: 'card', position: { x: -480, y: 560 }, data: { title: 'Услуга 1', text: 'Описание первой услуги.',  price: 'от 10 000 ₸', image_url: '' } }
    const card2 = { id: newId('card'), type: 'card', position: { x: -120, y: 560 }, data: { title: 'Услуга 2', text: 'Описание второй услуги.', price: 'от 15 000 ₸', image_url: '' } }
    const form  = { id: newId('form'), type: 'form', position: { x:  240, y: 560 }, data: { title: 'Записаться', form_id: formId, form_title: formTitle } }
    return {
      nodes: [start, welcome, menu, card1, card2, form],
      edges: [...baseEdges,
        normalizeEdge({ id: newId('edge'), source: menu.id, target: card1.id, label: 'Услуга 1', data: { label: 'Услуга 1', row: 0, order: 0 } }),
        normalizeEdge({ id: newId('edge'), source: menu.id, target: card2.id, label: 'Услуга 2', data: { label: 'Услуга 2', row: 1, order: 0 } }),
        normalizeEdge({ id: newId('edge'), source: menu.id, target: form.id,  label: 'Записаться', data: { label: 'Записаться', row: 2, order: 0 } }),
      ],
    }
  }

  const form     = { id: newId('form'), type: 'form', position: { x: -280, y: 560 }, data: { title: 'Форма заявки', form_id: formId, form_title: formTitle } }
  const contacts = { id: newId('text'), type: 'text', position: { x:   80, y: 560 }, data: { title: 'Контакты', text: 'Наши контакты:\n+7 777 123 45 67\nул. Абая 123' } }
  const end      = { id: newId('end'),  type: 'end',  position: { x: -100, y: 760 }, data: { title: 'Финал' } }
  return {
    nodes: [start, welcome, menu, form, contacts, end],
    edges: [...baseEdges,
      normalizeEdge({ id: newId('edge'), source: menu.id,     target: form.id,     label: 'Оставить заявку', data: { label: 'Оставить заявку', row: 0, order: 0 } }),
      normalizeEdge({ id: newId('edge'), source: menu.id,     target: contacts.id, label: 'Контакты',        data: { label: 'Контакты',        row: 1, order: 0 } }),
      normalizeEdge({ id: newId('edge'), source: form.id,     target: end.id,      label: '' }),
      normalizeEdge({ id: newId('edge'), source: contacts.id, target: end.id,      label: '' }),
    ],
  }
}

// ─── Canvas ───────────────────────────────────────────────────────────────────

function BuilderCanvas() {
  const { id }     = useParams()
  const navigate   = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { bot, setBot } = useOutletContext()
  const reactFlow  = useReactFlow()

  const [nodes, setNodes]           = useState([])
  const [edges, setEdges]           = useState([])
  const [forms, setForms]           = useState([])
  const [loading, setLoading]       = useState(true)
  const [paletteTab, setPaletteTab] = useState('elements')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [saveState, setSaveState]   = useState('saved')
  const [publishErrors, setPublishErrors] = useState([])
  const [notice, setNotice]         = useState(null)
  const [publishedAt, setPublishedAt] = useState(null)
  const [selected, setSelected]     = useState(null)
  const [activeModal, setActiveModal] = useState(null)
  const [history, setHistory]       = useState([])
  const [future, setFuture]         = useState([])
  const booted      = useRef(false)
  const historyLock = useRef(false)

  const selectedNode = selected?.type === 'node' ? nodes.find(n => n.id === selected.id) : null
  const selectedEdge = selected?.type === 'edge' ? edges.find(e => e.id === selected.id) : null
  const validationErrors = useMemo(() => validateScenario(nodes, edges), [nodes, edges])

  const topNav = useMemo(() => [
    { label: 'Редактор',   icon: PanelLeft,    key: null },
    { label: 'Заявки',     icon: ClipboardList, key: 'leads' },
    { label: 'Telegram',   icon: Send,          key: 'connect' },
    { label: 'Настройки',  icon: Settings,      key: 'settings' },
  ], [])

  // ── History ─────────────────────────────────────────────────────────────────

  const pushHistory = useCallback((prevNodes, prevEdges) => {
    if (historyLock.current || !booted.current) return
    setHistory(h => [...h.slice(-39), { nodes: prevNodes, edges: prevEdges }])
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

  // ── Load ─────────────────────────────────────────────────────────────────────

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

  // ── Sync panel from URL ───────────────────────────────────────────────────────

  useEffect(() => {
    const panel = searchParams.get('panel')
    if (['leads', 'connect', 'settings'].includes(panel)) setActiveModal(panel)
  }, [searchParams])

  // ── Autosave ─────────────────────────────────────────────────────────────────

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

  // ── ReactFlow handlers ────────────────────────────────────────────────────────

  const onNodesChange = useCallback(changes => updateNodes(prev => applyNodeChanges(changes, prev)), [updateNodes])
  const onEdgesChange = useCallback(changes => updateEdges(prev => applyEdgeChanges(changes, prev).map(normalizeEdge)), [updateEdges])

  const onConnect = useCallback(connection => {
    const sameSource = edges.filter(e => e.source === connection.source)
    const edge = normalizeEdge({ ...connection, id: newId('edge'), label: 'Кнопка', data: { label: 'Кнопка', row: sameSource.length, order: 0 } })
    updateEdges(prev => addEdge(edge, prev).map(normalizeEdge))
  }, [edges, updateEdges])

  // ── Node / edge actions ───────────────────────────────────────────────────────

  const addNode = useCallback((type, position) => {
    const pos = position || reactFlow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    updateNodes(prev => [...prev, createNode(type, pos, forms)])
    setPaletteOpen(false)
  }, [forms, reactFlow, updateNodes])

  const onDrop = useCallback(e => {
    e.preventDefault()
    const type = e.dataTransfer.getData('application/reactflow')
    if (type) addNode(type, reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY }))
  }, [addNode, reactFlow])

  const updateNodeData = useCallback((nodeId, patch) => {
    updateNodes(prev => prev.map(n => n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n))
  }, [updateNodes])

  const updateEdgeData = useCallback((edgeId, patch) => {
    updateEdges(prev => prev.map(e => e.id === edgeId
      ? normalizeEdge({ ...e, ...patch, data: { ...(e.data || {}), ...(patch.data || {}), label: patch.label ?? patch.data?.label ?? e.data?.label } })
      : e
    ))
  }, [updateEdges])

  const deleteNode = useCallback((nodeId) => {
    updateNodes(prev => prev.filter(n => n.id !== nodeId))
    updateEdges(prev => prev.filter(e => e.source !== nodeId && e.target !== nodeId))
    setSelected(null)
  }, [updateEdges, updateNodes])

  const deleteEdge = useCallback((edgeId) => {
    updateEdges(prev => prev.filter(e => e.id !== edgeId))
    setSelected(null)
  }, [updateEdges])

  const addMenuButton = useCallback((menuId) => {
    const menu  = nodes.find(n => n.id === menuId)
    const count = edges.filter(e => e.source === menuId).length
    const target = createNode('text', { x: (menu?.position?.x || 0) + 340, y: (menu?.position?.y || 0) + count * 150 }, forms)
    target.data.title = `Ответ ${count + 1}`
    target.data.text  = 'Текст ответа для этой кнопки.'
    const edge = normalizeEdge({ id: newId('edge'), source: menuId, target: target.id, label: `Кнопка ${count + 1}`, data: { label: `Кнопка ${count + 1}`, row: count, order: 0 } })
    pushHistory(nodes, edges)
    setNodes(prev => [...prev, target])
    setEdges(prev => [...prev, edge])
  }, [edges, forms, nodes, pushHistory])

  const createDefaultForm = useCallback(async (nodeId) => {
    const form = await createForm(id, { title: 'Форма заявки', intro_message: 'Оставьте данные, и мы свяжемся с вами.', success_message: 'Спасибо! Мы свяжемся с вами в ближайшее время.' })
    const question = await createQuestion(form.id, { question_text: 'Как с вами связаться?', question_type: 'text', required: true, sort_order: 0 })
    const fullForm = { ...form, questions: [question] }
    setForms(prev => [...prev, fullForm])
    updateNodeData(nodeId, { form_id: form.id, title: form.title, form_title: form.title })
  }, [id, updateNodeData])

  // ── Presets ───────────────────────────────────────────────────────────────────

  const applyPreset = useCallback((preset) => {
    const { nodes: presetNodes, edges: presetEdges } = buildPreset(preset, forms)
    pushHistory(nodes, edges)
    setNodes(presetNodes)
    setEdges(presetEdges)
    setSelected(null)
    setPaletteOpen(false)
    setTimeout(() => reactFlow.fitView({ padding: 0.2 }), 0)
  }, [edges, forms, nodes, pushHistory, reactFlow])

  // ── Undo / Redo ───────────────────────────────────────────────────────────────

  const undo = useCallback(() => {
    setHistory(prev => {
      const last = prev.at(-1)
      if (!last) return prev
      historyLock.current = true
      setFuture(f => [{ nodes, edges }, ...f])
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
      setHistory(h => [...h, { nodes, edges }])
      setNodes(next.nodes)
      setEdges(next.edges)
      setTimeout(() => { historyLock.current = false }, 0)
      return prev.slice(1)
    })
  }, [edges, nodes])

  // ── Publish ───────────────────────────────────────────────────────────────────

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
      const errs   = Array.isArray(detail) ? detail : [detail || 'Не удалось опубликовать сценарий.']
      setPublishErrors(errs)
      setNotice({ type: 'error', title: 'Не удалось опубликовать', text: errs[0] })
    }
  }, [edges, id, nodes, reactFlow])

  // ── Modal helpers ─────────────────────────────────────────────────────────────

  const openModal = (key) => { setActiveModal(key); setSearchParams(key ? { panel: key } : {}) }

  // ── Render ────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      </div>
    )
  }

  const nodesWithCounts = nodes.map(node =>
    (node.type === 'menu' || node.type === 'reply_keyboard')
      ? { ...node, data: { ...node.data, button_count: edges.filter(e => e.source === node.id).length } }
      : node
  )

  return (
    <div className="fixed inset-0 z-[80] flex min-h-0 flex-col bg-[#f7f9fc] text-slate-900">

      {/* ── Topbar ─────────────────────────────────────────────────────────── */}
      <div className="relative z-40 flex h-[68px] shrink-0 items-center justify-between border-b border-slate-200 bg-white/92 px-5 shadow-sm backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <button onClick={() => setPaletteOpen(v => !v)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50">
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
            <p className="mt-0.5 text-xs text-slate-400">
              {publishedAt ? `Опубликовано: ${new Date(publishedAt).toLocaleString('ru')}` : 'Сценарий еще не опубликован'}
            </p>
          </div>
          <div className="ml-2 hidden items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 xl:flex">
            {topNav.map(item => {
              const Icon = item.icon
              const active = item.key === null ? !activeModal : activeModal === item.key
              return (
                <button key={item.label} onClick={() => openModal(item.key)} className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-all duration-200 ${active ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:bg-white hover:text-slate-800 hover:shadow-sm'}`}>
                  <Icon size={15} /> {item.label}
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/dashboard')} className="builder-top-btn"><Home size={15} /> Все боты</button>
          <button onClick={undo} disabled={!history.length} className="builder-icon-btn"><Undo2 size={16} /></button>
          <button onClick={redo} disabled={!future.length}  className="builder-icon-btn"><Redo2  size={16} /></button>
          <button onClick={() => reactFlow.fitView({ padding: 0.2 })} className="builder-top-btn"><Hand size={15} /> В центр</button>
          <button onClick={publish} className="builder-publish"><Rocket size={15} /> Опубликовать</button>
        </div>
      </div>

      {/* ── Canvas area (desktop) ──────────────────────────────────────────── */}
      <div className="relative hidden flex-1 min-h-0 overflow-hidden lg:block">

        {/* Toast */}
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
              <button onClick={() => setNotice(null)} className="text-slate-300 transition hover:text-slate-500"><X size={16} /></button>
            </div>
          </div>
        )}

        {/* Palette */}
        <PalettePanel
          open={paletteOpen}
          onClose={() => setPaletteOpen(v => !v)}
          tab={paletteTab}
          onTabChange={setPaletteTab}
          onAddNode={addNode}
          onApplyPreset={applyPreset}
        />

        {/* ReactFlow */}
        <main className="absolute inset-0" onDrop={onDrop} onDragOver={e => e.preventDefault()}>
          {(publishErrors.length > 0 || validationErrors.length > 0) && (
            <div className="builder-validation absolute left-5 top-5 z-20 max-w-md rounded-2xl border border-amber-200 bg-white/95 p-4 shadow-xl backdrop-blur">
              <div className="mb-2 flex items-center justify-between gap-4">
                <p className="text-sm font-bold text-slate-900">Проверка сценария</p>
                <button onClick={() => setPublishErrors([])} className="text-slate-400 hover:text-slate-600"><X size={16} /></button>
              </div>
              <ul className="space-y-1 text-xs leading-relaxed text-slate-600">
                {(publishErrors.length ? publishErrors : validationErrors).slice(0, 6).map(err => <li key={err}>• {err}</li>)}
              </ul>
            </div>
          )}
          <ReactFlow
            nodes={nodesWithCounts}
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

        {/* Inspector */}
        {(selectedNode || selectedEdge) && (
          <aside className="builder-inspector-panel absolute bottom-5 right-5 top-5 z-30 w-[410px] shrink-0 overflow-hidden rounded-[26px] border border-slate-200 bg-white/96 shadow-2xl shadow-slate-900/15 backdrop-blur-xl">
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
          </aside>
        )}

        {/* Modals */}
        {activeModal === 'leads'    && <LeadsModal    botId={id}  onClose={() => openModal(null)} />}
        {activeModal === 'connect'  && <ConnectModal  botId={id}  bot={bot} setBot={setBot} onClose={() => openModal(null)} />}
        {activeModal === 'settings' && <SettingsModal botId={id}  bot={bot} setBot={setBot} onClose={() => openModal(null)} onDeleted={() => navigate('/dashboard')} />}
      </div>

      {/* ── Mobile placeholder ─────────────────────────────────────────────── */}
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
