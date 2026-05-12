import { defaultEdgeOptions } from './constants'

export function newId(type) {
  return `${type}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`
}

export function defaultData(type, forms = []) {
  const form = forms[0]
  const map = {
    start:          { title: 'Старт', welcome_text: '' },
    text:           { title: 'Сообщение', text: 'Напишите сообщение для пользователя.' },
    menu:           { title: 'Главное меню', text: 'Выберите действие:', columns: 1 },
    buttons:        { title: 'Главное меню', text: 'Выберите действие:', columns: 1 },
    reply_keyboard: { title: 'Нижнее меню', text: 'Выберите действие:', columns: 2, persistent: true },
    form:           { title: form?.title || 'Форма заявки', form_id: form?.id || '', form_title: form?.title || '' },
    link:           { title: 'Ссылка', text: 'Перейдите по ссылке:', button_text: 'Открыть', url: 'https://example.com' },
    photo:          { title: 'Фото', url: 'https://example.com/image.jpg', caption: 'Описание изображения' },
    file:           { title: 'Файл', url: 'https://example.com/file.pdf', caption: 'Документ для скачивания' },
    card:           { title: 'Карточка услуги', text: 'Описание услуги или товара.', price: '', image_url: '' },
    delay:          { title: 'Пауза', seconds: 2 },
    condition:      { title: 'Условие', text: 'Переход зависит от переменной.', rules: [], default_edge_id: '' },
    jump:           { title: 'Переход', target_node_id: '' },
    end:            { title: 'Финал' },
  }
  return map[type] || map.text
}

export function createNode(type, position, forms) {
  return { id: newId(type), type, position, data: defaultData(type, forms) }
}

export function normalizeNode(node) {
  const type = node.type === 'buttons' ? 'menu' : (node.type || 'text')
  return { ...node, type, position: node.position || { x: 0, y: 0 }, data: { ...defaultData(type), ...(node.data || {}) } }
}

export function normalizeEdge(edge) {
  const data = edge.data || {}
  const label = edge.label ?? data.label ?? ''
  return {
    ...defaultEdgeOptions,
    ...edge,
    label,
    data: { ...data, label, row: data.row ?? 0, order: data.order ?? 0 },
  }
}

export function isValidUrl(value) {
  if (String(value || '').includes('{{')) return true
  try {
    const url = new URL(value || '')
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname)
  } catch {
    return false
  }
}

export function validateScenario(nodes, edges) {
  const errors = []
  const byId = new Map(nodes.map(n => [n.id, n]))
  const starts = nodes.filter(n => n.type === 'start')
  const outgoing = new Map()
  edges.forEach(e => {
    if (!outgoing.has(e.source)) outgoing.set(e.source, [])
    outgoing.get(e.source).push(e)
  })
  // Include jump targets as virtual edges for reachability
  nodes.forEach(n => {
    if (n.type === 'jump' && n.data?.target_node_id) {
      const list = outgoing.get(n.id) || []
      list.push({ source: n.id, target: n.data.target_node_id })
      outgoing.set(n.id, list)
    }
  })

  if (starts.length !== 1) errors.push('В сценарии должен быть ровно один блок Старт.')
  if (starts[0]) {
    const seen = new Set()
    const stack = [starts[0].id]
    while (stack.length) {
      const cur = stack.pop()
      if (seen.has(cur)) continue
      seen.add(cur)
      ;(outgoing.get(cur) || []).forEach(e => byId.has(e.target) && stack.push(e.target))
    }
    if (nodes.some(n => !seen.has(n.id))) errors.push('Есть блоки без пути от Старт.')
  }

  nodes.forEach(node => {
    const d = node.data || {}
    const nodeEdges = outgoing.get(node.id) || []
    if (node.type === 'text' && !String(d.text || '').trim())
      errors.push('У текстового блока должен быть текст.')
    if (node.type === 'menu' || node.type === 'reply_keyboard') {
      const isKeyboard = node.type === 'reply_keyboard'
      if (!nodeEdges.length)
        errors.push(isKeyboard ? 'У нижнего меню должна быть хотя бы одна кнопка.' : 'У меню должен быть хотя бы один переход.')
      if (nodeEdges.some(e => !String(e.label || e.data?.label || '').trim()))
        errors.push(isKeyboard ? 'Подпишите все кнопки нижнего меню.' : 'Подпишите все кнопки в меню.')
    }
    if (node.type === 'form' && !d.form_id)
      errors.push('В блоке формы выберите форму.')
    if (node.type === 'link' && !isValidUrl(d.url))
      errors.push('У блока ссылки должен быть корректный URL.')
    if ((node.type === 'photo' || node.type === 'file') && !isValidUrl(d.url))
      errors.push('У медиа-блоков должна быть корректная ссылка на файл.')
    if (node.type === 'condition' && nodeEdges.length < 2)
      errors.push('У условия должно быть минимум два выхода.')
    if (node.type === 'condition') {
      const edgeIds = new Set(nodeEdges.map(edge => edge.id))
      ;(d.rules || []).forEach(rule => {
        if (!rule.variable) errors.push('В правиле условия выберите переменную.')
        if (!edgeIds.has(rule.edge_id)) errors.push('В правиле условия выберите ветку перехода.')
      })
      if (d.default_edge_id && !edgeIds.has(d.default_edge_id)) errors.push('Запасная ветка условия должна вести в существующий переход.')
    }
    if (node.type === 'jump' && !node.data?.target_node_id)
      errors.push("У блока 'Перейти к блоку' выберите целевой блок.")
  })

  return [...new Set(errors)]
}
