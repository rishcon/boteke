// Graph execution engine — mirrors scenario_runtime.py logic

function buildMaps(nodes, edges) {
  const nodeById = {}
  const outgoing = {}
  const edgeById = {}
  for (const n of nodes) if (n.id) nodeById[n.id] = n
  for (const e of edges) {
    if (e.id) edgeById[e.id] = e
    if (!outgoing[e.source]) outgoing[e.source] = []
    outgoing[e.source].push(e)
  }
  for (const k of Object.keys(outgoing)) {
    outgoing[k].sort((a, b) =>
      (a.data?.row ?? 0) - (b.data?.row ?? 0) || (a.data?.order ?? 0) - (b.data?.order ?? 0)
    )
  }
  return { nodeById, outgoing, edgeById }
}

function firstTarget(outgoing, nodeId) {
  return (outgoing[nodeId] || [])[0]?.target ?? null
}

function buildInlineKb(edges) {
  const rows = {}
  for (const e of edges) {
    const row = e.data?.row ?? 0
    if (!rows[row]) rows[row] = []
    rows[row].push({ label: e.label || e.data?.label || 'Далее', targetId: e.target })
  }
  return Object.keys(rows).sort((a, b) => +a - +b).map(r => rows[r])
}

function buildReplyKb(edges) {
  const rows = {}
  for (const e of edges) {
    const row = e.data?.row ?? 0
    if (!rows[row]) rows[row] = []
    rows[row].push({ label: e.label || e.data?.label || 'Далее', targetId: e.target })
  }
  return Object.keys(rows).sort((a, b) => +a - +b).map(r => rows[r])
}

function conditionTarget(outgoing, nodeId, lastAnswer) {
  const edges = outgoing[nodeId] || []
  const norm = String(lastAnswer || '').trim().toLowerCase()
  let fallback = null
  for (const e of edges) {
    const d = e.data || {}
    if (d.default) fallback = e.target
    else if (d.condition_value && norm.includes(String(d.condition_value).trim().toLowerCase())) return e.target
  }
  return fallback ?? firstTarget(outgoing, nodeId)
}

// Execute nodes from startNodeId until user input is required.
// Returns { messages: BotMessage[], state: Session }
function runFrom(nodes, edges, forms, startNodeId, session) {
  const { nodeById, outgoing } = buildMaps(nodes, edges)
  let cur = startNodeId
  const msgs = []
  let steps = 0

  while (cur && steps < 60) {
    steps++
    const node = nodeById[cur]
    if (!node) break
    const type = node.type
    const d = node.data || {}

    if (type === 'start') { cur = firstTarget(outgoing, cur); continue }

    if (type === 'text') {
      msgs.push({ kind: 'text', text: d.text || '' })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'link') {
      msgs.push({ kind: 'link', text: d.text || 'Откройте ссылку:', buttonText: d.button_text || 'Открыть', url: d.url || '' })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'photo') {
      msgs.push({ kind: 'photo', url: d.url || '', caption: d.caption || '' })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'file') {
      msgs.push({ kind: 'file', url: d.url || '', caption: d.caption || '' })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'card') {
      const nodeEdges = outgoing[cur] || []
      const keyboard = nodeEdges.length ? buildInlineKb(nodeEdges) : null
      msgs.push({ kind: 'card', title: d.title || '', text: d.text || '', price: d.price || '', imageUrl: d.image_url || '', keyboard })
      if (keyboard) return { msgs, state: { ...session, nodeId: cur, waitFor: 'inline' } }
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'delay') {
      const secs = Math.min(Math.max(Number(d.seconds ?? 1), 0), 30)
      if (secs) msgs.push({ kind: 'delay', seconds: secs })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'condition') {
      cur = conditionTarget(outgoing, cur, session.lastAnswer || '')
      continue
    }

    if (type === 'menu' || type === 'buttons') {
      const nodeEdges = outgoing[cur] || []
      const keyboard = buildInlineKb(nodeEdges)
      msgs.push({ kind: 'menu', text: d.text || d.title || 'Выберите действие:', keyboard })
      return { msgs, state: { ...session, nodeId: cur, waitFor: 'inline' } }
    }

    if (type === 'reply_keyboard') {
      const nodeEdges = outgoing[cur] || []
      const keyboard = buildReplyKb(nodeEdges)
      msgs.push({ kind: 'rk', text: d.text || d.title || 'Выберите действие:', keyboard })
      return { msgs, state: { ...session, nodeId: cur, waitFor: 'reply', replyKeys: keyboard } }
    }

    if (type === 'form') {
      const form = forms.find(f => f.id === d.form_id)
      if (!form || !form.questions?.length) {
        msgs.push({ kind: 'text', text: 'Форма не настроена.' })
        return { msgs, state: { ...session, nodeId: null, waitFor: null } }
      }
      const qs = [...form.questions].sort((a, b) => a.sort_order - b.sort_order)
      const newSess = { ...session, nodeId: cur, waitFor: 'form', form, qs, qStep: 0, qAnswers: {} }
      const intro = []
      if (form.intro_message) intro.push({ kind: 'text', text: form.intro_message })
      intro.push({ kind: 'text', text: qs[0].question_text })
      return { msgs: [...msgs, ...intro], state: newSess }
    }

    if (type === 'jump') {
      const t = d.target_node_id
      if (t && nodeById[t]) { cur = t; continue }
      break
    }

    if (type === 'end') {
      msgs.push({ kind: 'system', text: '— Конец сценария —' })
      return { msgs, state: { nodeId: null, waitFor: null, replyKeys: null, lastAnswer: '' } }
    }

    cur = firstTarget(outgoing, cur)
  }

  return { msgs, state: { ...session, nodeId: cur } }
}

export function initSession() {
  return { nodeId: null, waitFor: null, replyKeys: null, lastAnswer: '', form: null, qs: null, qStep: 0, qAnswers: {} }
}

export function startScenario(nodes, edges, forms) {
  const start = nodes.find(n => n.type === 'start')
  if (!start) return { msgs: [{ kind: 'system', text: 'Нет блока Старт в сценарии.' }], state: initSession() }
  return runFrom(nodes, edges, forms, start.id, initSession())
}

export function onInlineClick(nodes, edges, forms, targetId, session) {
  return runFrom(nodes, edges, forms, targetId, { ...session, waitFor: null })
}

export function onUserText(nodes, edges, forms, text, session) {
  const { waitFor, nodeId } = session

  if (waitFor === 'reply') {
    const { outgoing } = buildMaps(nodes, edges)
    const nodeEdges = outgoing[nodeId] || []
    const norm = text.trim().toLowerCase()
    const match = nodeEdges.find(e => (e.label || e.data?.label || '').trim().toLowerCase() === norm)
    if (match) return runFrom(nodes, edges, forms, match.target, { ...session, waitFor: null, replyKeys: null, lastAnswer: text })
    return { msgs: [{ kind: 'system', text: 'Выберите одну из кнопок.' }], state: session }
  }

  if (waitFor === 'form') {
    const { qs, qStep, qAnswers, form, nodeId: formNodeId } = session
    const updated = { ...qAnswers, [qs[qStep].question_text]: text }

    if (qStep + 1 < qs.length) {
      return {
        msgs: [{ kind: 'text', text: qs[qStep + 1].question_text }],
        state: { ...session, qStep: qStep + 1, qAnswers: updated, lastAnswer: text },
      }
    }

    // Form complete
    const cleared = { nodeId: formNodeId, waitFor: null, replyKeys: null, lastAnswer: text, form: null, qs: null, qStep: 0, qAnswers: {} }
    const { outgoing } = buildMaps(nodes, edges)
    const nextId = firstTarget(outgoing, formNodeId)
    const lead = { kind: 'lead', answers: updated }
    const success = { kind: 'text', text: form.success_message || 'Спасибо! Заявка принята.' }
    if (nextId) {
      const cont = runFrom(nodes, edges, forms, nextId, cleared)
      return { msgs: [success, lead, ...cont.msgs], state: cont.state }
    }
    return { msgs: [success, lead], state: cleared }
  }

  return { msgs: [], state: session }
}
