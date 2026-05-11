import { newId, normalizeEdge } from './utils'


export function buildPreset(preset, forms) {
  const formId = forms[0]?.id || ''
  const formTitle = forms[0]?.title || ''
  const start = { id: 'start', type: 'start', position: { x: -120, y: 40 }, data: { title: 'Старт' } }
  const welcome = {
    id: newId('text'),
    type: 'text',
    position: { x: -120, y: 190 },
    data: { title: 'Приветствие', text: 'Привет! Добро пожаловать. Выберите, что вас интересует:' },
  }
  const menu = {
    id: newId('menu'),
    type: 'menu',
    position: { x: -120, y: 360 },
    data: { title: 'Главное меню', text: 'Выберите раздел:', columns: 1 },
  }

  const baseEdges = [
    normalizeEdge({ id: newId('edge'), source: start.id, target: welcome.id, label: '' }),
    normalizeEdge({ id: newId('edge'), source: welcome.id, target: menu.id, label: '' }),
  ]

  if (preset === 'catalog') {
    const card1 = { id: newId('card'), type: 'card', position: { x: -480, y: 560 }, data: { title: 'Услуга 1', text: 'Описание первой услуги.', price: 'от 10 000 ₸', image_url: '' } }
    const card2 = { id: newId('card'), type: 'card', position: { x: -120, y: 560 }, data: { title: 'Услуга 2', text: 'Описание второй услуги.', price: 'от 15 000 ₸', image_url: '' } }
    const form = { id: newId('form'), type: 'form', position: { x: 240, y: 560 }, data: { title: 'Записаться', form_id: formId, form_title: formTitle } }
    return {
      nodes: [start, welcome, menu, card1, card2, form],
      edges: [
        ...baseEdges,
        normalizeEdge({ id: newId('edge'), source: menu.id, target: card1.id, label: 'Услуга 1', data: { label: 'Услуга 1', row: 0, order: 0 } }),
        normalizeEdge({ id: newId('edge'), source: menu.id, target: card2.id, label: 'Услуга 2', data: { label: 'Услуга 2', row: 1, order: 0 } }),
        normalizeEdge({ id: newId('edge'), source: menu.id, target: form.id, label: 'Записаться', data: { label: 'Записаться', row: 2, order: 0 } }),
      ],
    }
  }

  const form = { id: newId('form'), type: 'form', position: { x: -280, y: 560 }, data: { title: 'Форма заявки', form_id: formId, form_title: formTitle } }
  const contacts = { id: newId('text'), type: 'text', position: { x: 80, y: 560 }, data: { title: 'Контакты', text: 'Наши контакты:\n+7 777 123 45 67\nул. Абая 123' } }
  const end = { id: newId('end'), type: 'end', position: { x: -100, y: 760 }, data: { title: 'Финал' } }

  return {
    nodes: [start, welcome, menu, form, contacts, end],
    edges: [
      ...baseEdges,
      normalizeEdge({ id: newId('edge'), source: menu.id, target: form.id, label: 'Оставить заявку', data: { label: 'Оставить заявку', row: 0, order: 0 } }),
      normalizeEdge({ id: newId('edge'), source: menu.id, target: contacts.id, label: 'Контакты', data: { label: 'Контакты', row: 1, order: 0 } }),
      normalizeEdge({ id: newId('edge'), source: form.id, target: end.id, label: '' }),
      normalizeEdge({ id: newId('edge'), source: contacts.id, target: end.id, label: '' }),
    ],
  }
}
