import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, Bot, Download,
  RefreshCw, Send, Smile, X,
} from 'lucide-react'
import { initSession, onInlineClick, onUserText, startScenario } from './emulator'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function nowTime() {
  return new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })
}

// ─── Bubble tail SVG paths ────────────────────────────────────────────────────

// Incoming tail (bottom-left, white)
function TailIn() {
  return (
    <svg className="absolute -left-[8px] bottom-0" width="8" height="13" viewBox="0 0 8 13" fill="none">
      <path d="M8 0 C8 0 0 5 0 13 L8 13 Z" fill="#ffffff" />
    </svg>
  )
}

// Outgoing tail (bottom-right, mint green)
function TailOut() {
  return (
    <svg className="absolute -right-[8px] bottom-0" width="8" height="13" viewBox="0 0 8 13" fill="none">
      <path d="M0 0 C0 0 8 5 8 13 L0 13 Z" fill="#effdde" />
    </svg>
  )
}

// ─── Bubble timestamp + tick ──────────────────────────────────────────────────

function Stamp({ time, out }) {
  return (
    <span className="ml-2 inline-flex shrink-0 items-center gap-0.5 align-bottom text-[11px] leading-none" style={{ color: out ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.35)' }}>
      {time}
      {out && (
        <svg width="15" height="11" viewBox="0 0 15 11" fill="none" className="-mr-0.5">
          <path d="M1 5.5L5 9.5L14 1" stroke="#53bdeb" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4.5 5.5L8.5 9.5" stroke="#53bdeb" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}
    </span>
  )
}

// ─── Inline keyboard (Telegram style) ────────────────────────────────────────

function InlineKb({ keyboard, onClickBtn }) {
  if (!keyboard?.length) return null
  return (
    <div className="mt-1 w-full overflow-hidden rounded-xl" style={{ border: '1px solid rgba(0,0,0,0.15)', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
      {keyboard.map((row, ri) => (
        <div key={ri} className="flex" style={{ borderTop: ri > 0 ? '1px solid rgba(0,0,0,0.12)' : 'none' }}>
          {row.map((btn, bi) => (
            <button
              key={bi}
              onClick={() => onClickBtn(btn.targetId)}
              className="flex-1 py-2.5 text-[13px] font-semibold transition-all active:opacity-60"
              style={{
                background: bi === 0 && row.length === 1
                  ? 'linear-gradient(180deg,#ffffff 0%,#f6faff 100%)'
                  : 'linear-gradient(180deg,#ffffff 0%,#f6faff 100%)',
                color: '#2ca5e0',
                borderLeft: bi > 0 ? '1px solid rgba(0,0,0,0.12)' : 'none',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'linear-gradient(180deg,#eaf5fd 0%,#d8eefa 100%)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'linear-gradient(180deg,#ffffff 0%,#f6faff 100%)' }}
            >
              {btn.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

// ─── Message components ───────────────────────────────────────────────────────

function BubbleIn({ children, time, keyboard, onClickBtn }) {
  return (
    <div className="mr-auto flex flex-col items-start gap-0.5" style={{ maxWidth: '78%' }}>
      <div className="relative rounded-[16px_16px_16px_4px] bg-white px-3 py-2 shadow-sm" style={{ minWidth: 60 }}>
        <TailIn />
        {children}
        {time && (
          <div className="mt-0.5 flex justify-end">
            <Stamp time={time} out={false} />
          </div>
        )}
      </div>
      {keyboard && <InlineKb keyboard={keyboard} onClickBtn={onClickBtn} />}
    </div>
  )
}

function BubbleOut({ children, time }) {
  return (
    <div className="ml-auto flex flex-col items-end" style={{ maxWidth: '78%' }}>
      <div className="relative rounded-[16px_16px_4px_16px] px-3 py-2 shadow-sm" style={{ background: '#effdde', minWidth: 60 }}>
        <TailOut />
        {children}
        {time && (
          <div className="mt-0.5 flex justify-end">
            <Stamp time={time} out={true} />
          </div>
        )}
      </div>
    </div>
  )
}

// Service message (center pill)
function ServiceMsg({ text }) {
  return (
    <div className="flex justify-center py-1">
      <span className="rounded-full px-3 py-1 text-[12px] text-white" style={{ background: 'rgba(0,0,0,0.32)' }}>
        {text}
      </span>
    </div>
  )
}

function MsgText({ text, style }) {
  return <p className={`text-[14px] leading-[1.4] text-[#222] whitespace-pre-wrap ${style || ''}`}>{text}</p>
}

// ─── Message router ───────────────────────────────────────────────────────────

function Message({ msg, onClickBtn }) {
  const c = msg.content
  const time = c._time

  if (msg.from === 'user') {
    return (
      <BubbleOut time={time}>
        <MsgText text={c.text} />
      </BubbleOut>
    )
  }

  if (c.kind === 'system') return <ServiceMsg text={c.text} />

  if (c.kind === 'delay') return (
    <ServiceMsg text={`⏱ пауза ${c.seconds} сек.`} />
  )

  if (c.kind === 'lead') return (
    <div className="mx-auto w-full overflow-hidden rounded-2xl bg-white shadow-sm" style={{ maxWidth: '88%' }}>
      <div className="flex items-center gap-2 border-b border-[#f0f0f0] px-3 py-2" style={{ background: '#f7f7f7' }}>
        <span className="text-[13px] font-bold text-[#2ca5e0]">✓ Заявка получена</span>
      </div>
      <div className="px-3 py-2 space-y-1.5">
        {Object.entries(c.answers).map(([q, a]) => (
          <div key={q}>
            <p className="text-[11px] text-[#aaa]">{q}</p>
            <p className="text-[13px] text-[#222]">{a}</p>
          </div>
        ))}
      </div>
    </div>
  )

  if (c.kind === 'photo') return (
    <BubbleIn time={time} keyboard={c.keyboard} onClickBtn={onClickBtn}>
      <div className="-mx-3 -mt-2 mb-2 overflow-hidden rounded-t-[14px]">
        <img
          src={c.url} alt="" draggable={false}
          className="max-h-52 w-full object-cover"
          onError={e => { e.target.style.display = 'none' }}
        />
      </div>
      {c.caption && <MsgText text={c.caption} />}
    </BubbleIn>
  )

  if (c.kind === 'file') return (
    <BubbleIn time={time}>
      <a href={c.url} target="_blank" rel="noopener noreferrer"
        className="flex items-center gap-3 no-underline">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
          style={{ background: '#2ca5e0' }}>
          <Download size={20} className="text-white" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-[#2ca5e0]">
            {c.caption || 'Документ'}
          </p>
          <p className="text-[12px] text-[#aaa]">файл</p>
        </div>
      </a>
    </BubbleIn>
  )

  if (c.kind === 'card') return (
    <BubbleIn time={time} keyboard={c.keyboard} onClickBtn={onClickBtn}>
      {c.imageUrl && (
        <div className="-mx-3 -mt-2 mb-2 overflow-hidden rounded-t-[14px]">
          <img src={c.imageUrl} alt={c.title} draggable={false}
            className="max-h-44 w-full object-cover"
            onError={e => { e.target.style.display = 'none' }} />
        </div>
      )}
      {c.title && <p className="text-[14px] font-bold text-[#222] leading-tight">{c.title}</p>}
      {c.text  && <p className="mt-0.5 text-[13px] text-[#555]">{c.text}</p>}
      {c.price && <p className="mt-1 text-[14px] font-bold text-[#2ca5e0]">{c.price}</p>}
    </BubbleIn>
  )

  if (c.kind === 'link') return (
    <BubbleIn time={time}>
      <MsgText text={c.text} />
      <a href={c.url} target="_blank" rel="noopener noreferrer"
        className="mt-2 flex w-full items-center justify-center rounded-xl py-2 text-[13px] font-semibold text-[#2ca5e0] no-underline hover:bg-[#f4f4f4]">
        {c.buttonText}
      </a>
    </BubbleIn>
  )

  // text / menu / rk — all render as text bubble
  return (
    <BubbleIn time={time} keyboard={c.keyboard} onClickBtn={onClickBtn}>
      <MsgText text={c.text} />
    </BubbleIn>
  )
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export function EmulatorPanel({ nodes, edges, forms, botName, onClose }) {
  const [collapsed, setCollapsed] = useState(false)
  const [history, setHistory]     = useState([])
  const [session, setSession]     = useState(initSession)
  const [input, setInput]         = useState('')
  const bottomRef = useRef(null)
  const inputRef  = useRef(null)

  // Drag
  const [pos, setPos] = useState({
    x: Math.max(20, window.innerWidth  - 380),
    y: Math.max(20, (window.innerHeight - 680) / 2),
  })
  const drag = useRef({ active: false, ox: 0, oy: 0 })

  useEffect(() => {
    const mv = (e) => {
      if (!drag.current.active) return
      setPos({
        x: Math.max(0, Math.min(window.innerWidth  - 336, e.clientX - drag.current.ox)),
        y: Math.max(0, Math.min(window.innerHeight - 80,  e.clientY - drag.current.oy)),
      })
    }
    const up = () => { drag.current.active = false }
    window.addEventListener('mousemove', mv)
    window.addEventListener('mouseup',   up)
    return () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up) }
  }, [])

  const startDrag = (e) => {
    if (e.button !== 0) return
    drag.current = { active: true, ox: e.clientX - pos.x, oy: e.clientY - pos.y }
    e.preventDefault()
  }

  // Chat helpers
  const stamp = (msgs) => msgs.map(m => ({ ...m, _time: nowTime() }))

  const appendBot = (msgs, newState) => {
    setHistory(prev => [...prev, ...stamp(msgs).map(m => ({ from: 'bot', content: m }))])
    setSession(newState)
  }

  const restart = () => {
    const { msgs, state } = startScenario(nodes, edges, forms)
    setHistory(stamp(msgs).map(m => ({ from: 'bot', content: m })))
    setSession(state)
    setInput('')
  }

  useEffect(() => { restart() }, [])

  useEffect(() => {
    if (!collapsed) setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
  }, [history, collapsed])

  const handleBtn = (targetId) => {
    const { msgs, state } = onInlineClick(nodes, edges, forms, targetId, session)
    appendBot(msgs, state)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const handleReplyKey = (label) => {
    setHistory(prev => [...prev, { from: 'user', content: { kind: 'user_text', text: label, _time: nowTime() } }])
    const { msgs, state } = onUserText(nodes, edges, forms, label, session)
    appendBot(msgs, state)
  }

  const handleSend = () => {
    const text = input.trim()
    if (!text || !['form', 'reply'].includes(session.waitFor)) return
    setHistory(prev => [...prev, { from: 'user', content: { kind: 'user_text', text, _time: nowTime() } }])
    setInput('')
    const { msgs, state } = onUserText(nodes, edges, forms, text, session)
    appendBot(msgs, state)
  }

  const canType   = session.waitFor === 'form' || session.waitFor === 'reply'
  const replyKeys = session.waitFor === 'reply' ? session.replyKeys : null

  // ── Collapsed: round FAB ──────────────────────────────────────────────────
  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        title={botName || 'Симулятор'}
        className="group flex h-14 w-14 items-center justify-center rounded-full shadow-2xl transition-all hover:scale-110 active:scale-95"
        style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 300, background: '#2ca5e0', boxShadow: '0 8px 24px rgba(44,165,224,0.5)' }}
      >
        <Bot size={24} className="text-white" />
        <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-xl bg-[#1e2d3d] px-3 py-1.5 text-xs font-semibold text-white shadow-lg group-hover:block">
          {botName || 'Симулятор'}
        </span>
      </button>
    )
  }

  // ── Expanded: phone mockup ────────────────────────────────────────────────
  return (
    <div
      style={{ position: 'fixed', left: pos.x, top: pos.y, zIndex: 300, width: 336, height: 660, border: '8px solid #1a1a2e', borderRadius: 44, background: '#1a1a2e', boxShadow: '0 32px 80px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.1)' }}
    >
      {/* Side buttons (decorative) */}
      <div className="absolute -right-[12px] top-[120px] h-[70px] w-[5px] rounded-r-full bg-[#111]" />
      <div className="absolute -left-[12px] top-[100px] h-[45px] w-[5px] rounded-l-full bg-[#111]" />
      <div className="absolute -left-[12px] top-[155px] h-[45px] w-[5px] rounded-l-full bg-[#111]" />

      {/* Screen */}
      <div className="flex h-full flex-col overflow-hidden rounded-[36px] bg-black">

        {/* iOS status bar */}
        <div className="grid shrink-0 items-center px-5" style={{ gridTemplateColumns: '1fr auto 1fr', height: 44, background: '#2b5278' }}>
          <span className="text-[12px] font-semibold text-white">9:41</span>
          {/* Dynamic Island — perfectly centered */}
          <div className="h-[26px] w-[100px] rounded-full bg-black" />
          <div className="flex items-center justify-end gap-1.5">
            <svg width="15" height="11" viewBox="0 0 16 11" fill="white" opacity=".9">
              <rect x="0"  y="4"   width="3" height="7"   rx="1"/>
              <rect x="4"  y="2.5" width="3" height="8.5" rx="1"/>
              <rect x="8"  y="1"   width="3" height="10"  rx="1"/>
              <rect x="12" y="0"   width="3" height="11"  rx="1"/>
            </svg>
            <svg width="16" height="12" viewBox="0 0 16 12" fill="white" opacity=".9">
              <path d="M8 0C4.9 0 2.1 1.2 0 3.2L1.4 4.6C3.1 2.9 5.4 1.9 8 1.9s4.9 1 6.6 2.7L16 3.2C13.9 1.2 11.1 0 8 0z"/>
              <path d="M8 3.8C5.9 3.8 4 4.6 2.6 6l1.4 1.4C5.1 6.3 6.5 5.7 8 5.7s2.9.6 4 1.7L13.4 6C12 4.6 10.1 3.8 8 3.8z"/>
              <circle cx="8" cy="10" r="2"/>
            </svg>
            <div className="flex h-[12px] w-[23px] items-center rounded-[3px] border border-white/70 px-0.5">
              <div className="h-[8px] w-[15px] rounded-[2px] bg-white" />
            </div>
          </div>
        </div>

        {/* Telegram header — draggable */}
        <div
          onMouseDown={startDrag}
          className="flex shrink-0 cursor-grab items-center gap-2.5 px-3 py-2.5 active:cursor-grabbing"
          style={{ background: 'linear-gradient(180deg,#2b5278 0%,#2b5278 100%)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}
        >
          <button onClick={() => setCollapsed(true)} className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10">
            <ArrowLeft size={20} />
          </button>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ background: 'linear-gradient(135deg,#64b5f6,#1565c0)' }}>
            <Bot size={18} className="text-white" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-tight text-white">{botName || 'Бот'}</p>
            <p className="text-[12px]" style={{ color: '#72b8e8' }}>бот</p>
          </div>

          <div className="flex items-center gap-1">
            <button onClick={restart} title="Перезапустить" className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10">
              <RefreshCw size={16} />
            </button>
            <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:bg-white/10">
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Chat background + messages */}
        <div
          className="flex flex-col flex-1 overflow-y-auto px-2 py-2 gap-1"
          style={{
            background: '#efeff3',
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23d4d4d8' fill-opacity='0.25'%3E%3Ccircle cx='20' cy='20' r='2'/%3E%3C/g%3E%3C/svg%3E")`,
          }}
        >
          {history.map((msg, i) => (
            <Message key={i} msg={msg} onClickBtn={handleBtn} />
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Reply keyboard (Telegram style) */}
        {replyKeys && (
          <div className="shrink-0 border-t border-[#c8c8cc]" style={{ background: '#dfe1e6' }}>
            {replyKeys.map((row, ri) => (
              <div key={ri} className="flex border-b border-[#c8c8cc] last:border-b-0">
                {row.map((btn, bi) => (
                  <button key={bi} onClick={() => handleReplyKey(btn.label)}
                    className={`flex-1 py-3 text-[14px] font-medium text-[#222] transition hover:bg-white/60 active:bg-white/80 ${bi > 0 ? 'border-l border-[#c8c8cc]' : ''}`}
                    style={{ background: 'rgba(255,255,255,0.5)' }}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Telegram input bar */}
        <div className="shrink-0 flex items-center gap-1.5 px-2 py-2" style={{ background: '#efeff3', borderTop: '1px solid #d8d8dc' }}>
          <button className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#8d8d93] hover:bg-black/5">
            <Smile size={22} />
          </button>
          <div className="flex-1 flex items-center gap-1 rounded-full bg-white px-3 py-1.5 shadow-sm" style={{ minHeight: 38 }}>
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
              disabled={!canType}
              placeholder={canType
                ? (session.waitFor === 'form' ? 'Сообщение...' : 'Сообщение...')
                : 'Выберите вариант выше'}
              className="flex-1 bg-transparent text-[14px] text-[#222] outline-none placeholder:text-[#aaa] disabled:cursor-not-allowed"
            />
            {!input && (
              <button className="shrink-0 text-[#8d8d93]">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 15c1.66 0 3-1.34 3-3V6c0-1.66-1.34-3-3-3S9 4.34 9 6v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 15 6.7 12H5c0 3.42 2.72 6.23 6 6.72V21h2v-2.28c3.28-.49 6-3.3 6-6.72h-1.7z"/>
                </svg>
              </button>
            )}
          </div>
          <button
            onClick={handleSend}
            disabled={!canType || !input.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition-all active:scale-90 disabled:opacity-40"
            style={{ background: input.trim() && canType ? '#2ca5e0' : '#8d8d93' }}
          >
            <Send size={16} className={input.trim() && canType ? 'translate-x-px' : ''} />
          </button>
        </div>

        {/* iOS home indicator */}
        <div className="flex h-6 shrink-0 items-center justify-center" style={{ background: '#efeff3' }}>
          <div className="h-[5px] w-28 rounded-full bg-black/20" />
        </div>

      </div>
    </div>
  )
}
