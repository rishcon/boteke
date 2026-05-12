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
  return buildInlineKb(edges)
}

function answerBuckets(value) {
  if (!value || typeof value !== 'object') return { answers: {}, form: {} }
  if (value.answers || value.form) return { answers: value.answers || {}, form: value.form || {} }
  return { answers: value, form: {} }
}

const GENERIC_CHOICE_LABELS = new Set([
  'далее', 'назад', 'вернуться', 'главное меню', 'меню', 'записаться', 'оставить заявку',
  'faq', 'частые вопросы', 'контакты', 'связаться', 'подробнее', 'открыть',
])

function rememberEdgeChoice(session, edge) {
  const value = String(edge?.label || edge?.data?.label || '').trim()
  if (!value || GENERIC_CHOICE_LABELS.has(value.toLowerCase())) return session
  const { answers, form } = answerBuckets(session.answersJson)
  return {
    ...session,
    answersJson: {
      answers: { ...answers, 'Выбранный раздел': answers['Выбранный раздел'] || value },
      form: { ...form, service: form.service || value },
    },
  }
}

function nextUnansweredIndex(qs, startIndex, answersJson) {
  const { form } = answerBuckets(answersJson)
  for (let i = Math.max(startIndex, 0); i < qs.length; i++) {
    const key = qs[i].variable_key
    if (key && String(form[key] || '').trim()) continue
    return i
  }
  return null
}

function getVariable(session, path) {
  const { form } = answerBuckets(session.answersJson)
  const context = {
    user: { first_name: 'Алия', username: 'aliya_demo', id: '1001' },
    bot: { name: 'Boteke' },
    form,
  }
  return String(path || '').split('.').reduce((acc, key) => acc && acc[key], context) ?? ''
}

function render(value, session) {
  if (typeof value !== 'string') return value
  return value.replace(/{{\s*([a-zA-Z0-9_.]+)\s*}}/g, (_, path) => String(getVariable(session, path)))
}

function compare(actual, operator, expected) {
  const left = String(actual ?? '').trim()
  const right = String(expected ?? '').trim()
  if (operator === 'empty') return left === ''
  if (operator === 'not_empty') return left !== ''
  if (operator === 'contains') return left.toLowerCase().includes(right.toLowerCase())
  if (operator === 'greater_than') return Number(left.replace(',', '.')) > Number(right.replace(',', '.'))
  if (operator === 'less_than') return Number(left.replace(',', '.')) < Number(right.replace(',', '.'))
  return left.toLowerCase() === right.toLowerCase()
}

function conditionTarget(outgoing, node, session) {
  const edges = outgoing[node.id] || []
  const edgeById = Object.fromEntries(edges.map(edge => [edge.id, edge]))
  const rules = node.data?.rules || []
  for (const rule of rules) {
    if (!rule.edge_id || !edgeById[rule.edge_id]) continue
    if (compare(getVariable(session, rule.variable), rule.operator || 'equals', rule.value || '')) {
      return edgeById[rule.edge_id].target
    }
  }
  if (node.data?.default_edge_id && edgeById[node.data.default_edge_id]) return edgeById[node.data.default_edge_id].target

  const { answers } = answerBuckets(session.answersJson)
  const lastAnswer = String(Object.values(answers).at(-1) || '').trim().toLowerCase()
  let fallback = null
  for (const e of edges) {
    const d = e.data || {}
    if (d.default) fallback = e.target
    else if (d.condition_value && lastAnswer.includes(String(d.condition_value).trim().toLowerCase())) return e.target
  }
  return fallback ?? firstTarget(outgoing, node.id)
}

function validateAnswer(question, text) {
  const value = String(text || '').trim()
  if (question.required && !value) return 'Ответ обязателен.'
  if (!value) return null
  if (question.question_type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return 'Введите корректный email.'
  if (question.question_type === 'phone' && !/^\+?[0-9\s().-]{7,}$/.test(value)) return 'Введите корректный телефон.'
  if (question.question_type === 'number' && Number.isNaN(Number(value.replace(',', '.')))) return 'Введите число.'
  if (question.question_type === 'choice') {
    const options = question.options_json || []
    if (options.length && !options.some(option => option.toLowerCase() === value.toLowerCase())) return 'Выберите один из вариантов.'
  }
  return null
}

function choiceKeyboard(question) {
  return question.question_type === 'choice'
    ? (question.options_json || []).map(option => [{ label: option }])
    : null
}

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

    if (type === 'start') {
      const nodeEdges = outgoing[cur] || []
      if (nodeEdges.length > 1) {
        const welcome = render(d.welcome_text || '', session).trim()
        if (welcome) msgs.push({ kind: 'text', text: welcome })
        msgs.push({ kind: 'menu', text: 'Выберите раздел:', keyboard: buildInlineKb(nodeEdges) })
        return { msgs, state: { ...session, nodeId: cur, waitFor: 'inline' } }
      }
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'text') {
      msgs.push({ kind: 'text', text: render(d.text || '', session) })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'link') {
      msgs.push({ kind: 'link', text: render(d.text || 'Откройте ссылку:', session), buttonText: render(d.button_text || 'Открыть', session), url: render(d.url || '', session) })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'photo') {
      msgs.push({ kind: 'photo', url: render(d.url || '', session), caption: render(d.caption || '', session) })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'file') {
      msgs.push({ kind: 'file', url: render(d.url || '', session), caption: render(d.caption || '', session) })
      cur = firstTarget(outgoing, cur)
      continue
    }

    if (type === 'card') {
      const nodeEdges = outgoing[cur] || []
      const keyboard = nodeEdges.length ? buildInlineKb(nodeEdges) : null
      msgs.push({ kind: 'card', title: render(d.title || '', session), text: render(d.text || '', session), price: render(d.price || '', session), imageUrl: render(d.image_url || '', session), keyboard })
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
      cur = conditionTarget(outgoing, node, session)
      continue
    }

    if (type === 'menu' || type === 'buttons') {
      const nodeEdges = outgoing[cur] || []
      const keyboard = buildInlineKb(nodeEdges)
      msgs.push({ kind: 'menu', text: render(d.text || d.title || 'Выберите действие:', session), keyboard })
      return { msgs, state: { ...session, nodeId: cur, waitFor: 'inline' } }
    }

    if (type === 'reply_keyboard') {
      const nodeEdges = outgoing[cur] || []
      const keyboard = buildReplyKb(nodeEdges)
      msgs.push({ kind: 'rk', text: render(d.text || d.title || 'Выберите действие:', session), keyboard })
      return { msgs, state: { ...session, nodeId: cur, waitFor: 'reply', replyKeys: keyboard } }
    }

    if (type === 'form') {
      const form = forms.find(f => f.id === d.form_id)
      if (!form || !form.questions?.length) {
        msgs.push({ kind: 'text', text: 'Форма не настроена.' })
        return { msgs, state: { ...session, nodeId: null, waitFor: null } }
      }
      const qs = [...form.questions].sort((a, b) => a.sort_order - b.sort_order)
      const { answers, form: formValues } = answerBuckets(session.answersJson)
      const baseSess = { ...session, answersJson: { answers: { ...answers }, form: { ...formValues } } }
      const firstIndex = nextUnansweredIndex(qs, 0, baseSess.answersJson)
      if (firstIndex === null) {
        cur = firstTarget(outgoing, cur)
        continue
      }
      const newSess = { ...baseSess, nodeId: cur, waitFor: 'form', form, qs, qStep: firstIndex, replyKeys: choiceKeyboard(qs[firstIndex]) }
      const intro = []
      if (form.intro_message) intro.push({ kind: 'text', text: render(form.intro_message, newSess) })
      intro.push({ kind: 'text', text: render(qs[firstIndex].question_text, newSess) })
      return { msgs: intro, state: newSess }
    }

    if (type === 'jump') {
      const t = d.target_node_id
      if (t && nodeById[t]) { cur = t; continue }
      break
    }

    if (type === 'end') {
      msgs.push({ kind: 'system', text: '— Конец сценария —' })
      return { msgs, state: initSession() }
    }

    cur = firstTarget(outgoing, cur)
  }

  return { msgs, state: { ...session, nodeId: cur } }
}

export function initSession() {
  return { nodeId: null, waitFor: null, replyKeys: null, form: null, qs: null, qStep: 0, answersJson: { answers: {}, form: {} } }
}

export function startScenario(nodes, edges, forms) {
  const start = nodes.find(n => n.type === 'start')
  if (!start) return { msgs: [{ kind: 'system', text: 'Нет блока Старт в сценарии.' }], state: initSession() }
  return runFrom(nodes, edges, forms, start.id, initSession())
}

export function onInlineClick(nodes, edges, forms, targetId, session) {
  const { outgoing } = buildMaps(nodes, edges)
  const edge = (outgoing[session.nodeId] || []).find(e => e.target === targetId)
  return runFrom(nodes, edges, forms, targetId, rememberEdgeChoice({ ...session, waitFor: null }, edge))
}

export function onUserText(nodes, edges, forms, text, session) {
  const { waitFor, nodeId } = session

  if (waitFor === 'reply') {
    const { outgoing } = buildMaps(nodes, edges)
    const nodeEdges = outgoing[nodeId] || []
    const norm = text.trim().toLowerCase()
    const match = nodeEdges.find(e => (e.label || e.data?.label || '').trim().toLowerCase() === norm)
    if (match) return runFrom(nodes, edges, forms, match.target, rememberEdgeChoice({ ...session, waitFor: null, replyKeys: null }, match))
    return { msgs: [{ kind: 'system', text: 'Выберите одну из кнопок.' }], state: session }
  }

  if (waitFor === 'form') {
    const { qs, qStep, form, nodeId: formNodeId } = session
    const question = qs[qStep]
    const error = validateAnswer(question, text)
    if (error) return { msgs: [{ kind: 'system', text: error }, { kind: 'text', text: render(question.question_text, session) }], state: session }

    const { answers, form: formValues } = answerBuckets(session.answersJson)
    const updatedAnswers = { ...answers, [question.question_text]: text }
    const updatedForm = { ...formValues }
    if (question.variable_key) updatedForm[question.variable_key] = text
    const nextSession = { ...session, answersJson: { answers: updatedAnswers, form: updatedForm } }

    const nextIndex = nextUnansweredIndex(qs, qStep + 1, nextSession.answersJson)
    if (nextIndex !== null) {
      const nextQ = qs[nextIndex]
      return {
        msgs: [{ kind: 'text', text: render(nextQ.question_text, nextSession) }],
        state: { ...nextSession, qStep: nextIndex, replyKeys: choiceKeyboard(nextQ) },
      }
    }

    const cleared = { ...nextSession, nodeId: formNodeId, waitFor: null, replyKeys: null, form: null, qs: null, qStep: 0 }
    const { outgoing } = buildMaps(nodes, edges)
    const nextId = firstTarget(outgoing, formNodeId)
    const lead = { kind: 'lead', answers: updatedAnswers }
    const success = { kind: 'text', text: render(form.success_message || 'Спасибо! Заявка принята.', cleared) }
    if (nextId) {
      const cont = runFrom(nodes, edges, forms, nextId, cleared)
      return { msgs: [success, lead, ...cont.msgs], state: cont.state }
    }
    return { msgs: [success, lead], state: cleared }
  }

  return { msgs: [], state: session }
}
