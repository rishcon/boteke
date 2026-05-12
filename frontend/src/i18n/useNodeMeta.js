import { NODE_META } from '../components/builder/constants'
import useLangStore from '../store/langStore'

const KZ = {
  start:          { label: 'Бастау',         hint: 'Боттың басы' },
  text:           { label: 'Мәтін',           hint: 'Пайдаланушыға хабарлама' },
  menu:           { label: 'Мәзір',           hint: 'Көп түймелі тармақтар' },
  buttons:        { label: 'Мәзір',           hint: 'Көп түймелі тармақтар' },
  reply_keyboard: { label: 'Төменгі мәзір',   hint: 'Telegram пернетақтасы' },
  form:           { label: 'Форма',           hint: 'Өтінімді жинау' },
  link:           { label: 'Сілтеме',         hint: 'URL бар түйме' },
  photo:          { label: 'Фото',            hint: 'Жазуы бар сурет' },
  file:           { label: 'Файл',            hint: 'Пайдаланушыға құжат' },
  card:           { label: 'Карточка',        hint: 'Тауар немесе қызмет' },
  delay:          { label: 'Кідіріс',         hint: 'Сценарийдегі үзіліс' },
  condition:      { label: 'Шарт',            hint: 'Жауап бойынша тармақтау' },
  jump:           { label: 'Блокқа өту',      hint: 'Басқа блокқа өту' },
  end:            { label: 'Соңы',            hint: 'Тармақтың аяқталуы' },
}

export function useNodeMeta(type) {
  const lang = useLangStore(s => s.lang)
  const base = NODE_META[type] || NODE_META.text
  if (lang !== 'kz') return base
  const kz = KZ[type] || {}
  return { ...base, label: kz.label || base.label, hint: kz.hint || base.hint }
}

export function useAllNodeMeta() {
  const lang = useLangStore(s => s.lang)
  if (lang !== 'kz') return NODE_META
  return Object.fromEntries(
    Object.entries(NODE_META).map(([type, meta]) => [
      type,
      { ...meta, label: KZ[type]?.label || meta.label, hint: KZ[type]?.hint || meta.hint },
    ])
  )
}
