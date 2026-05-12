import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Send, Sparkles, X } from 'lucide-react'
import { applyAIScenario, generateAIScenario } from '../../api/ai'
import { useT } from '../../i18n/useT'

function useExamples() {
  const t = useT()
  return [
    t(
      'Бот для салона красоты: меню услуг маникюр/педикюр/брови, прайс, FAQ, запись с выбором услуги + дата + телефон, разный финал по выбранной услуге.',
      'Сұлулық салоны боты: маникюр/педикюр/қас мәзірі, баға, FAQ, қызмет + күн + телефон таңдаумен жазылу, таңдалған қызмет бойынша финал.'
    ),
    t(
      'Бот для консультаций: меню направлений, мини-квиз по задаче, сбор имени + телефона + удобного времени, условие по теме, персональный финал.',
      'Консультация боты: бағыттар мәзірі, тапсырма бойынша мини-квиз, аты + телефоны + ыңғайлы уақыты, тақырып бойынша шарт, жекелендірілген финал.'
    ),
    t(
      'Бот для онлайн-школы: меню курсов, карточки программ, квиз по уровню, заявка с именем / телефоном / email, финал с переменными по выбранному курсу.',
      'Онлайн-мектеп боты: курс мәзірі, бағдарлама карточкалары, деңгей бойынша квиз, аты / телефоны / email өтінімі, таңдалған курс бойынша айнымалылармен финал.'
    ),
  ]
}

function useProgressSteps() {
  const t = useT()
  return [
    { text: t('Анализирую описание бизнеса...',             'Бизнес сипаттамасын талдаймын...'),            delay: 0 },
    { text: t('Планирую структуру меню и разделов...',      'Мәзір мен бөлімдер құрылымын жоспарлаймын...'),delay: 8000 },
    { text: t('Придумываю тексты для каждой позиции...',    'Әр позицияға мәтіндер ойлап табамын...'),     delay: 20000 },
    { text: t('Составляю форму заявки с вопросами...',      'Сұрақтармен өтінім форманы жасаймын...'),     delay: 35000 },
    { text: t('Создаю условия для разных вариантов...',     'Әртүрлі нұсқаларға шарттар жасаймын...'),    delay: 52000 },
    { text: t('Пишу персонализированные финалы...',         'Жекелендірілген финалдар жазамын...'),        delay: 68000 },
    { text: t('Добавляю FAQ и блок контактов...',           'FAQ және контактілер блогын қосамын...'),     delay: 85000 },
    { text: t('Связываю все блоки сценария...',             'Сценарийдің барлық блоктарын байланыстырамын...'), delay: 102000 },
    { text: t('Обогащаю детали и проверяю качество...',     'Мәліметтерді байытып, сапаны тексеремін...'), delay: 120000 },
    { text: t('Финальная обработка, почти готово...',       'Соңғы өңдеу, дайын болуда...'),               delay: 145000 },
  ]
}

function typeSummary(nodes) {
  const counts = nodes.reduce((acc, n) => ({ ...acc, [n.type]: (acc[n.type] || 0) + 1 }), {})
  return Object.entries(counts).map(([t, c]) => `${t}: ${c}`).join(' · ')
}

function BotAvatar() {
  return (
    <div className="relative shrink-0 h-9 w-9 overflow-hidden rounded-[11px] bg-[#0b1526] ring-1 ring-blue-200/40">
      <img
        src="/boteke.png"
        alt=""
        className="absolute w-[165%] -left-[32%] -top-[2%] pointer-events-none"
      />
    </div>
  )
}

function ThinkingDots() {
  return (
    <span className="ml-1.5 inline-flex gap-0.5 align-middle">
      {[0, 150, 300].map(d => (
        <span
          key={d}
          className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-bounce"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </span>
  )
}

export function AIBuilderModal({ botId, nodes, edges, forms, onApply, onClose }) {
  const t = useT()
  const EXAMPLES = useExamples()
  const PROGRESS_STEPS = useProgressSteps()
  const [mode, setMode] = useState('create')
  const [prompt, setPrompt] = useState('')
  const [draft, setDraft] = useState(null)
  const [loading, setLoading] = useState(false)
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState('')
  const [showExamples, setShowExamples] = useState(false)
  const [progressStep, setProgressStep] = useState(0)
  const timersRef = useRef([])

  // Escape to close
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Progress steps timing
  useEffect(() => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []

    if (!loading) {
      setProgressStep(0)
      return
    }

    setProgressStep(0)
    PROGRESS_STEPS.forEach((step, i) => {
      if (i === 0) return
      const id = setTimeout(() => setProgressStep(i), step.delay)
      timersRef.current.push(id)
    })

    return () => timersRef.current.forEach(clearTimeout)
  }, [loading])

  const generate = async () => {
    if (!prompt.trim() || loading) return
    setLoading(true)
    setError('')
    setDraft(null)
    try {
      setDraft(await generateAIScenario(botId, { prompt, mode, nodes, edges, forms }))
    } catch (err) {
      setError(err.response?.data?.detail || 'Не удалось сгенерировать сценарий.')
    } finally {
      setLoading(false)
    }
  }

  const apply = async () => {
    if (!draft || draft.status !== 'ready' || applying) return
    setApplying(true)
    setError('')
    try {
      onApply(await applyAIScenario(botId, draft))
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(Array.isArray(detail) ? detail[0] : detail || 'Не удалось применить AI-сценарий.')
    } finally {
      setApplying(false)
    }
  }

  const botMessage = error
    ? error
    : draft?.status === 'needs_clarification'
      ? t('Нужно уточнить несколько деталей, чтобы сделать действительно полезного бота:', 'Шынымен пайдалы бот жасау үшін бірнеше мәліметті нақтылау керек:')
      : draft?.status === 'ready'
        ? draft.summary
        : t('Опишите бизнес и задачу — я соберу полноценный сценарий с меню, формами, условиями и финалом с переменными.', 'Бизнес пен тапсырманы сипаттаңыз — мен мәзір, формалар, шарттар және айнымалылармен финалы бар толыққанды сценарий жинаймын.')

  return (
    <div className="absolute inset-0 z-40 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/20 backdrop-blur-[2px] ai-backdrop-in"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative z-10 flex h-full w-[460px] flex-col overflow-hidden bg-white shadow-2xl shadow-slate-900/30 ai-panel-slide-in">

        {/* ── Header ─────────────────────────────────────── */}
        <div className="relative h-[196px] shrink-0 overflow-hidden bg-gradient-to-br from-[#0b1424] via-[#0c1e4e] to-[#13103c] px-6 pt-6">
          <div className="pointer-events-none absolute -right-14 -top-14 h-60 w-60 rounded-full bg-blue-500/20 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-10 h-36 w-36 rounded-full bg-indigo-600/20 blur-2xl" />

          <button
            onClick={onClose}
            className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-xl text-white/40 transition hover:bg-white/10 hover:text-white/80"
          >
            <X size={17} />
          </button>

          <div className="relative z-10 max-w-[250px]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-blue-300">
              <Sparkles size={9} />
              {t('AI-сборщик', 'AI-жинақтаушы')}
            </span>
            <h2 className="mt-2.5 text-[22px] font-extrabold leading-tight tracking-tight text-white">
              Boteke AI
            </h2>
            <p className="mt-1 text-[13px] leading-snug text-slate-400">
              {t('Соберу полноценного бота по вашему описанию', 'Сипаттамаңыз бойынша толыққанды бот жинаймын')}
            </p>
          </div>

          <img
            src="/boteke.png"
            alt="Boteke"
            className={`pointer-events-none absolute bottom-0 right-3 z-10 h-[184px] w-auto select-none drop-shadow-[0_10px_32px_rgba(0,0,0,0.45)] ${loading ? 'boteke-thinking' : 'boteke-idle'}`}
          />
        </div>

        {/* ── Mode toggle ──────────────────────────────────── */}
        <div className="shrink-0 border-b border-slate-100 bg-white px-4 py-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm">
            {[['create', t('Создать с нуля', 'Нөлден жасау')], ['extend', t('Дополнить текущего', 'Қазіргісін толықтыру')]].map(([val, label]) => (
              <button
                key={val}
                onClick={() => setMode(val)}
                disabled={loading}
                className={`rounded-lg py-2 font-semibold transition-all duration-200 disabled:opacity-50 ${mode === val ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Chat content ─────────────────────────────────── */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">

          {/* Bot speech bubble */}
          <div className="flex items-start gap-3">
            <BotAvatar />
            <div className="max-w-[340px] rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-3 text-sm leading-relaxed text-slate-700">
              {loading ? (
                <span className="text-slate-600">
                  {PROGRESS_STEPS[progressStep].text}
                  <ThinkingDots />
                </span>
              ) : error ? (
                <span className="text-red-600">{botMessage}</span>
              ) : (
                botMessage
              )}
            </div>
          </div>

          {/* Progress indicator (visible only while loading) */}
          {loading && (
            <div className="pl-12 pr-2 space-y-2">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-slate-200 border-t-blue-500" />
                <span className="text-[12px] leading-snug text-slate-600">
                  {PROGRESS_STEPS[progressStep].text}
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="ai-progress-bar h-full w-full rounded-full" />
              </div>
            </div>
          )}

          {/* Clarification questions */}
          {draft?.status === 'needs_clarification' && (
            <div className="space-y-2 pl-12">
              {(draft.questions || []).map(q => (
                <button
                  key={q}
                  onClick={() => setPrompt(v => `${v.trim()}\n${q}: `.trimStart())}
                  className="w-full rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-left text-sm text-amber-800 transition hover:bg-amber-100"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Ready result */}
          {draft?.status === 'ready' && (
            <div className="space-y-3 pl-12">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-emerald-600">
                  {t('Черновик готов', 'Жоба дайын')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white px-3 py-2.5 text-center shadow-sm">
                    <p className="text-xl font-bold text-slate-800">{draft.forms?.length || 0}</p>
                    <p className="text-xs text-slate-500">{t('форм', 'форма')}</p>
                  </div>
                  <div className="rounded-xl bg-white px-3 py-2.5 text-center shadow-sm">
                    <p className="text-xl font-bold text-slate-800">{draft.nodes?.length || 0}</p>
                    <p className="text-xs text-slate-500">{t('блоков', 'блок')}</p>
                  </div>
                </div>
                {draft.nodes?.length > 0 && (
                  <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
                    {typeSummary(draft.nodes)}
                  </p>
                )}
              </div>

              {(draft.warnings || []).length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-amber-600">
                    {t('Предупреждения', 'Ескертулер')}
                  </p>
                  <ul className="space-y-1 text-xs text-amber-800">
                    {draft.warnings.map(w => <li key={w}>· {w}</li>)}
                  </ul>
                </div>
              )}

              <button
                onClick={apply}
                disabled={applying}
                className="w-full rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition-all hover:from-emerald-600 hover:to-teal-600 active:scale-[0.98] disabled:opacity-50"
              >
                {applying ? t('Применяем...', 'Қолданылуда...') : `✓  ${t('Применить в конструкторе', 'Конструкторға қолдану')}`}
              </button>
            </div>
          )}

          {/* Examples */}
          {!draft && !loading && (
            <div className="pl-12">
              <button
                onClick={() => setShowExamples(v => !v)}
                className="flex items-center gap-1.5 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-400 transition hover:text-slate-600"
              >
                {t('Примеры запросов', 'Сұраныс мысалдары')}
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-200 ${showExamples ? 'rotate-180' : ''}`}
                />
              </button>
              {showExamples && (
                <div className="mt-2 space-y-2">
                  {EXAMPLES.map(ex => (
                    <button
                      key={ex}
                      onClick={() => { setPrompt(ex); setShowExamples(false) }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs leading-relaxed text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Input footer ─────────────────────────────────── */}
        <div className="shrink-0 border-t border-slate-100 bg-white/95 p-4 backdrop-blur-sm">
          <div className="relative">
            <textarea
              rows={4}
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && e.ctrlKey) generate() }}
              disabled={loading}
              placeholder={t('Например: бот для салона красоты — меню услуг, запись на маникюр/педикюр с датой и телефоном...', 'Мысалы: сұлулық салоны боты — қызмет мәзірі, маникюр/педикюрге күн мен телефонмен жазылу...')}
              className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 pr-14 text-sm text-slate-800 placeholder-slate-400 transition focus:border-blue-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
            />
            <button
              onClick={generate}
              disabled={loading || !prompt.trim()}
              className="absolute bottom-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading
                ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                : <Send size={15} />
              }
            </button>
          </div>
          <p className="mt-1.5 text-center text-[11px] text-slate-400">{t('Ctrl + Enter для отправки', 'Ctrl + Enter жіберу үшін')}</p>
        </div>
      </div>
    </div>
  )
}
