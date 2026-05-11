import {
  Box, Check, CornerDownRight, File, FormInput, Image, Keyboard,
  LayoutGrid, Link as LinkIcon, MessageSquare,
  Play, Split, Timer,
} from 'lucide-react'
import { MarkerType } from '@xyflow/react'

export const NODE_META = {
  start:          { label: 'Старт',              hint: 'Начало бота',                      icon: Play,             accent: '#22c55e', bg: '#ecfdf5' },
  text:           { label: 'Текст',               hint: 'Сообщение пользователю',           icon: MessageSquare,    accent: '#2563eb', bg: '#eff6ff' },
  menu:           { label: 'Меню',                hint: 'Много кнопок и веток',             icon: LayoutGrid,       accent: '#10b981', bg: '#ecfdf5' },
  buttons:        { label: 'Меню',                hint: 'Много кнопок и веток',             icon: LayoutGrid,       accent: '#10b981', bg: '#ecfdf5' },
  reply_keyboard: { label: 'Нижнее меню',         hint: 'Кнопки в поле ввода Telegram',     icon: Keyboard,         accent: '#0ea5e9', bg: '#f0f9ff' },
  form:           { label: 'Форма',               hint: 'Сбор заявки',                      icon: FormInput,        accent: '#8b5cf6', bg: '#f5f3ff' },
  link:           { label: 'Ссылка',              hint: 'Кнопка с URL',                     icon: LinkIcon,         accent: '#f59e0b', bg: '#fffbeb' },
  photo:          { label: 'Фото',                hint: 'Картинка с подписью',              icon: Image,            accent: '#ec4899', bg: '#fdf2f8' },
  file:           { label: 'Файл',                hint: 'Документ пользователю',            icon: File,             accent: '#0f766e', bg: '#f0fdfa' },
  card:           { label: 'Карточка',            hint: 'Товар или услуга',                 icon: Box,              accent: '#7c3aed', bg: '#f5f3ff' },
  delay:          { label: 'Задержка',            hint: 'Пауза в сценарии',                 icon: Timer,            accent: '#64748b', bg: '#f8fafc' },
  condition:      { label: 'Условие',             hint: 'Разветвление по ответу',           icon: Split,            accent: '#ea580c', bg: '#fff7ed' },
  jump:           { label: 'Перейти к блоку',     hint: 'Телепортация к другому блоку',     icon: CornerDownRight,  accent: '#0891b2', bg: '#ecfeff' },
  end:            { label: 'Финал',               hint: 'Завершение ветки',                 icon: Check,            accent: '#64748b', bg: '#f8fafc' },
}

export const PALETTE = [
  { type: 'text',           group: 'Базовые'  },
  { type: 'menu',           group: 'Базовые'  },
  { type: 'reply_keyboard', group: 'Базовые'  },
  { type: 'form',           group: 'Базовые'  },
  { type: 'card',           group: 'Контент'  },
  { type: 'photo',          group: 'Контент'  },
  { type: 'file',           group: 'Контент'  },
  { type: 'link',           group: 'Контент'  },
  { type: 'condition',      group: 'Логика'   },
  { type: 'delay',          group: 'Логика'   },
  { type: 'jump',           group: 'Логика'   },
  { type: 'end',            group: 'Логика'   },
]

export const DEFAULT_VIEWPORT = { x: 0, y: 0, zoom: 0.85 }

export const defaultEdgeOptions = {
  type: 'smoothstep',
  markerEnd: { type: MarkerType.ArrowClosed, color: '#94a3b8' },
  style: { stroke: '#94a3b8', strokeWidth: 1.8 },
}
