import { Handle, Position } from '@xyflow/react'
import { Box } from 'lucide-react'
import { NODE_META } from './constants'
import { useNodeMeta } from '../../i18n/useNodeMeta'
import { useT } from '../../i18n/useT'

export function FlowNode({ id, type, data, selected }) {
  const meta = useNodeMeta(type)
  const t = useT()
  const Icon = meta.icon

  const preview = (() => {
    if (type === 'menu' || type === 'reply_keyboard')
      return `${data.text || meta.label} · ${t('кнопок', 'түйме')}: ${data.button_count ?? ''}`
    if (type === 'start')   return data.welcome_text || '—'
    if (type === 'form')    return data.form_title || t('Выберите форму', 'Форманы таңдаңыз')
    if (type === 'link')    return data.url
    if (type === 'photo' || type === 'file') return data.url
    if (type === 'card')    return [data.text, data.price].filter(Boolean).join(' · ')
    if (type === 'delay')   return `${data.seconds || 0} ${t('сек.', 'сек.')}`
    if (type === 'condition') return data.text
    if (type === 'end')     return t('Сценарий завершится', 'Сценарий аяқталады')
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
      {(type === 'menu' || type === 'reply_keyboard') && (
        <Handle type="source" position={Position.Right} id={`${id}-right`} className="!h-2.5 !w-2.5 !border-2 !border-white !bg-emerald-500" />
      )}
    </div>
  )
}

export const nodeTypes = Object.fromEntries(Object.keys(NODE_META).map(t => [t, FlowNode]))
