import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { addEdge, applyEdgeChanges, applyNodeChanges, useReactFlow } from '@xyflow/react'

import { createForm, createQuestion, getForms } from '../../api/forms'
import { getScenario, publishScenario, saveScenario } from '../../api/scenarios'
import { DEFAULT_VIEWPORT } from './constants'
import { buildPreset } from './presets'
import { autoLayoutNodes, createNode, newId, normalizeEdge, normalizeNode, validateScenario } from './utils'

export function useBuilderController() {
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
  const nodesWithCounts = useMemo(() => nodes.map(node =>
    (node.type === 'menu' || node.type === 'reply_keyboard')
      ? { ...node, data: { ...node.data, button_count: edges.filter(edge => edge.source === node.id).length } }
      : node
  ), [edges, nodes])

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
    booted.current = false
    setLoading(true)
    Promise.all([getScenario(id), getForms(id)])
      .then(([scenario, loadedForms]) => {
        setForms(loadedForms)
        setNodes((scenario.nodes || []).map(normalizeNode))
        setEdges((scenario.edges || []).map(normalizeEdge))
        setPublishedAt(scenario.published_at)
        setTimeout(() => {
          reactFlow.setViewport(scenario.viewport || DEFAULT_VIEWPORT)
          booted.current = true
        }, 0)
      })
      .finally(() => setLoading(false))
  }, [id, reactFlow])

  useEffect(() => {
    const panel = searchParams.get('panel')
    setActiveModal(panel === 'ai' ? 'ai' : null)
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

  const onNodesChange = useCallback(
    changes => updateNodes(prev => applyNodeChanges(changes, prev)),
    [updateNodes],
  )

  const onEdgesChange = useCallback(
    changes => updateEdges(prev => applyEdgeChanges(changes, prev).map(normalizeEdge)),
    [updateEdges],
  )

  const onConnect = useCallback((connection) => {
    const sameSource = edges.filter(edge => edge.source === connection.source)
    const edge = normalizeEdge({
      ...connection,
      id: newId('edge'),
      label: 'Кнопка',
      data: { label: 'Кнопка', row: sameSource.length, order: 0 },
    })
    updateEdges(prev => addEdge(edge, prev).map(normalizeEdge))
  }, [edges, updateEdges])

  const addNode = useCallback((type, position) => {
    const pos = position || reactFlow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    updateNodes(prev => [...prev, createNode(type, pos, forms)])
    setPaletteOpen(false)
  }, [forms, reactFlow, updateNodes])

  const onDrop = useCallback((event) => {
    event.preventDefault()
    const type = event.dataTransfer.getData('application/reactflow')
    if (type) addNode(type, reactFlow.screenToFlowPosition({ x: event.clientX, y: event.clientY }))
  }, [addNode, reactFlow])

  const updateNodeData = useCallback((nodeId, patch) => {
    updateNodes(prev => prev.map(node => node.id === nodeId ? { ...node, data: { ...node.data, ...patch } } : node))
  }, [updateNodes])

  const updateEdgeData = useCallback((edgeId, patch) => {
    updateEdges(prev => prev.map(edge => edge.id === edgeId
      ? normalizeEdge({
        ...edge,
        ...patch,
        data: { ...(edge.data || {}), ...(patch.data || {}), label: patch.label ?? patch.data?.label ?? edge.data?.label },
      })
      : edge
    ))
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

  const duplicateNode = useCallback((nodeId) => {
    const node = nodes.find(n => n.id === nodeId)
    if (!node) return
    const copy = { ...node, id: newId(node.type), position: { x: node.position.x + 50, y: node.position.y + 50 } }
    updateNodes(prev => [...prev, copy])
  }, [nodes, updateNodes])

  const updateFormQuestions = useCallback((formId, questions) => {
    setForms(prev => prev.map(f => f.id === formId ? { ...f, questions } : f))
  }, [])

  const addMenuButton = useCallback((menuId) => {
    const menu = nodes.find(node => node.id === menuId)
    const count = edges.filter(edge => edge.source === menuId).length
    const target = createNode('text', { x: (menu?.position?.x || 0) + 340, y: (menu?.position?.y || 0) + count * 150 }, forms)
    target.data.title = `Ответ ${count + 1}`
    target.data.text = 'Текст ответа для этой кнопки.'
    const edge = normalizeEdge({
      id: newId('edge'),
      source: menuId,
      target: target.id,
      label: `Кнопка ${count + 1}`,
      data: { label: `Кнопка ${count + 1}`, row: count, order: 0 },
    })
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
    const { nodes: presetNodes, edges: presetEdges } = buildPreset(preset, forms)
    pushHistory(nodes, edges)
    setNodes(presetNodes)
    setEdges(presetEdges)
    setSelected(null)
    setPaletteOpen(false)
    setTimeout(() => reactFlow.fitView({ padding: 0.2 }), 0)
  }, [edges, forms, nodes, pushHistory, reactFlow])

  const applyAIResult = useCallback((result) => {
    pushHistory(nodes, edges)
    setNodes((result.nodes || []).map(normalizeNode))
    setEdges((result.edges || []).map(normalizeEdge))
    setForms(result.forms || [])
    setSelected(null)
    setActiveModal(null)
    setSearchParams({})
    setNotice({ type: 'success', title: 'AI-сценарий применен', text: 'Проверьте сценарий и опубликуйте его вручную.' })
    setTimeout(() => reactFlow.fitView({ padding: 0.2 }), 0)
  }, [edges, nodes, pushHistory, reactFlow, setSearchParams])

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

  useEffect(() => {
    const handler = (e) => {
      const tag = document.activeElement?.tagName
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return

      if (e.key === 'Escape') { setSelected(null); return }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !e.metaKey) {
        e.preventDefault()
        if (selectedNode && selectedNode.type !== 'start') deleteNode(selectedNode.id)
        else if (selectedEdge) deleteEdge(selectedEdge.id)
        return
      }
      if (e.ctrlKey && !e.shiftKey && e.key === 'z') { e.preventDefault(); undo(); return }
      if (e.ctrlKey && ((e.shiftKey && e.key === 'Z') || e.key === 'y')) { e.preventDefault(); redo(); return }
      if (e.ctrlKey && e.key === 'd') {
        e.preventDefault()
        if (selectedNode) duplicateNode(selectedNode.id)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedNode, selectedEdge, deleteNode, deleteEdge, duplicateNode, undo, redo])

  const clearCanvas = useCallback(() => {
    const existing = nodes.find(n => n.type === 'start')
    pushHistory(nodes, edges)
    setNodes([{ id: 'start', type: 'start', position: existing?.position || { x: 200, y: 200 }, data: { title: 'Старт', welcome_text: '' } }])
    setEdges([])
    setSelected(null)
    setTimeout(() => reactFlow.fitView({ padding: 0.4 }), 50)
  }, [nodes, edges, pushHistory, reactFlow])

  const autoLayout = useCallback(() => {
    pushHistory(nodes, edges)
    const laid = autoLayoutNodes(nodes, edges)
    setNodes(laid)
    setTimeout(() => reactFlow.fitView({ padding: 0.2 }), 50)
  }, [nodes, edges, pushHistory, reactFlow])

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
      const errorsList = Array.isArray(detail) ? detail : [detail || 'Не удалось опубликовать сценарий.']
      setPublishErrors(errorsList)
      setNotice({ type: 'error', title: 'Не удалось опубликовать', text: errorsList[0] })
    }
  }, [edges, id, nodes, reactFlow])

  const openModal = useCallback((key) => {
    setActiveModal(key)
    setSearchParams(key ? { panel: key } : {})
  }, [setSearchParams])

  return {
    id,
    bot,
    setBot,
    loading,
    nodes,
    nodesWithCounts,
    edges,
    forms,
    selectedNode,
    selectedEdge,
    paletteTab,
    paletteOpen,
    saveState,
    publishErrors,
    validationErrors,
    notice,
    publishedAt,
    activeModal,
    historyLength: history.length,
    futureLength: future.length,
    navigate,
    reactFlow,
    setPaletteTab,
    setPaletteOpen,
    setPublishErrors,
    setNotice,
    setSelected,
    onNodesChange,
    onEdgesChange,
    onConnect,
    onDrop,
    addNode,
    clearCanvas,
    autoLayout,
    applyPreset,
    applyAIResult,
    updateNodeData,
    updateEdgeData,
    deleteNode,
    deleteEdge,
    duplicateNode,
    addMenuButton,
    createDefaultForm,
    updateFormQuestions,
    undo,
    redo,
    publish,
    openModal,
  }
}
