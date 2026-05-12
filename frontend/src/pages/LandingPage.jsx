import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n/useT'
import { LangToggle } from '../components/ui/LangToggle'

function useInView(threshold = 0.12) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect() } },
      { threshold },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [threshold])
  return [ref, visible]
}

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-700 text-sm text-white shadow-lg shadow-sky-500/25">🤖</span>
      <span className="text-lg font-extrabold tracking-tight text-slate-950">Boteke</span>
    </Link>
  )
}

function PhoneVisual() {
  return (
    <div className="relative mx-auto h-[430px] w-[360px] sm:h-[500px] sm:w-[420px] lg:h-[540px] lg:w-[455px]">
      <div className="absolute inset-12 rounded-full bg-cyan-400/25 blur-3xl" />
      <img src="/landing-phone.png" alt="Boteke" className="relative h-full w-full object-contain drop-shadow-2xl" />
    </div>
  )
}

function FeatureIcon({ name }) {
  const p = { className: 'h-6 w-6', viewBox: '0 0 24 24', fill: 'none' }
  const icons = {
    builder:       <svg {...p} stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" fill="white" fillOpacity="0.15" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" fill="white" fillOpacity="0.35" /></svg>,
    analytics:     <svg {...p} stroke="white" strokeWidth="2.2" strokeLinecap="round"><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /><line x1="2" y1="20" x2="22" y2="20" /></svg>,
    notifications: <svg {...p} stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" fill="white" fillOpacity="0.2" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>,
    ai:            <svg {...p} stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="4" fill="white" fillOpacity="0.2" /><circle cx="9" cy="14" r="1" fill="white" stroke="none" /><circle cx="15" cy="14" r="1" fill="white" stroke="none" /><path d="M9 18h6" /><path d="M8 7V5" /><path d="M16 7V5" /><path d="M12 7V3" /></svg>,
  }
  return icons[name] ?? icons.builder
}

export default function LandingPage() {
  const t = useT()
  const [statsRef, statsVis] = useInView()
  const [featRef,  featVis]  = useInView()
  const [procRef,  procVis]  = useInView()
  const [ctaRef,   ctaVis]   = useInView(0.2)

  const navItems = [
    { label: t('Функции', 'Мүмкіндіктер'),             href: '#features' },
    { label: t('Как работает', 'Қалай жұмыс істейді'), href: '#process'  },
    { label: t('Тарифы', 'Тарифтер'),                  href: '#pricing'  },
    { label: t('Вопросы', 'Сұрақтар'),                 href: '#faq'      },
  ]
  const stats = [
    { value: '15 000+', label: t('Ботов создано', 'Бот жасалды')                    },
    { value: '2M+',     label: t('Взаимодействий в месяц', 'Айлық өзара әрекеттер') },
    { value: '4.9/5',   label: t('Рейтинг пользователей', 'Пайдаланушы рейтингі')   },
  ]
  const features = [
    { icon: 'builder',       grad: 'from-blue-600 to-sky-400',     title: t('Конструктор ботов', 'Бот конструкторы'),          text: t('Собирайте сценарии, кнопки и формы без единой строки кода — визуально и быстро.', 'Кодсыз сценарийлер, түймелер және формалар жасаңыз — визуалды және жылдам.') },
    { icon: 'analytics',     grad: 'from-teal-500 to-cyan-400',    title: t('Аналитика заявок', 'Өтінімдер аналитикасы'),     text: t('Следите за заявками, источниками и активностью клиентов в реальном времени.', 'Өтінімдерді, көздерді және клиенттер белсенділігін нақты уақытта бақылаңыз.') },
    { icon: 'notifications', grad: 'from-amber-500 to-orange-400', title: t('Мгновенные уведомления', 'Лезде хабарламалар'),  text: t('Получайте новые заявки сразу в Telegram — не пропустите ни одного клиента.', 'Жаңа өтінімдерді тікелей Telegram-ға алыңыз — бірде бір клиентті жіберіп алмаңыз.') },
    { icon: 'ai',            grad: 'from-violet-600 to-purple-400', title: t('AI-интеграция', 'AI интеграциясы'),               text: t('Автоматизируйте ответы и помогайте клиентам быстрее с помощью искусственного интеллекта.', 'Жауаптарды автоматтандырыңыз және жасанды интеллектпен клиенттерге тезірек көмектесіңіз.') },
  ]
  const process = [
    { img: '/process-1.png', title: t('Спроектируйте поток бота', 'Бот ағымын жобалаңыз')       },
    { img: '/process-2.png', title: t('Подключите Telegram', 'Telegram-ды қосыңыз')              },
    { img: '/process-3.png', title: t('Запустите и привлекайте', 'Іске қосыңыз және тартыңыз')  },
  ]

  return (
    <main className="min-h-screen overflow-hidden bg-[#f6fbff] text-slate-950">

      {/* Hero */}
      <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_20%_40%,#dbeafe_0%,#e0f7ff_45%,#f0fdf4_80%,#f6fbff_100%)]">
        <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 -top-16 h-80 w-80 rounded-full bg-cyan-300/25 blur-3xl" />

        <header className="relative z-20 mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-8 text-[13px] font-semibold text-slate-700 md:flex">
            {navItems.map(item => <a key={item.href} href={item.href} className="transition hover:text-blue-700">{item.label}</a>)}
          </nav>
          <div className="flex items-center gap-3">
            <LangToggle />
            <Link to="/register" className="rounded-2xl bg-gradient-to-r from-blue-700 to-sky-400 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-600/30 transition hover:shadow-xl">
              {t('Попробовать бесплатно', 'Тегін бастау')}
            </Link>
          </div>
        </header>

        <div className="relative z-10 mx-auto grid max-w-5xl grid-cols-1 items-center gap-10 px-5 pb-16 pt-10 lg:grid-cols-[1fr_460px]">
          <div className="max-w-xl">
            <div className="animate-fade-up mb-7 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-4 py-2 shadow-sm backdrop-blur" style={{ animationDelay: '0ms' }}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-400 text-[10px] text-white">✨</span>
              <span className="text-[12px] font-semibold text-slate-600">{t('Конструктор для малого бизнеса', 'Шағын бизнеске арналған конструктор')}</span>
              <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{t('Бесплатно', 'Тегін')}</span>
            </div>

            <h1 className="animate-fade-up max-w-[560px] text-[40px] font-extrabold leading-[1.05] tracking-tight sm:text-[54px]" style={{ animationDelay: '90ms' }}>
              {t('Создавайте мощных', 'Қуатты')}{' '}
              <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">Telegram‑{t('ботов', 'боттарды')}</span>{' '}
              {t('без кода', 'кодсыз жасаңыз')}
            </h1>

            <p className="animate-fade-up mt-5 max-w-[480px] text-base leading-relaxed text-slate-600" style={{ animationDelay: '185ms' }}>
              {t(
                'Визуальный конструктор для приёма заявок. Подключите бота через BotFather, настройте кнопки и формы — и получайте клиентов уже сегодня.',
                'Өтінімдерді қабылдауға арналған визуалды конструктор. Ботты BotFather арқылы қосыңыз, түймелер мен формаларды баптаңыз — клиенттерді бүгін бастаңыз.'
              )}
            </p>

            <div className="animate-fade-up mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: '275ms' }}>
              <Link to="/register" className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-700 to-cyan-400 px-7 py-3.5 text-sm font-bold text-white shadow-xl shadow-sky-500/30 transition hover:-translate-y-0.5">
                {t('Создать бота бесплатно', 'Ботты тегін жасаңыз')} <span className="text-white/80">→</span>
              </Link>
              <a href="#process" className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/80 px-6 py-3.5 text-sm font-semibold text-slate-700 shadow-sm backdrop-blur transition hover:bg-white">
                {t('Как это работает', 'Қалай жұмыс істейді')}
              </a>
            </div>

            <div className="animate-fade-up mt-6 flex flex-wrap items-center gap-x-5 gap-y-2" style={{ animationDelay: '360ms' }}>
              {[t('Бесплатный тариф','Тегін тариф'), t('Без кредитной карты','Несие картасысыз'), t('Запуск за 15 минут','15 минутта іске қосу')].map(item => (
                <span key={item} className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
                  <span className="font-bold text-emerald-500">✓</span> {item}
                </span>
              ))}
            </div>
          </div>

          <div className="animate-slide-right hidden justify-center lg:flex" style={{ animationDelay: '160ms' }}>
            <PhoneVisual />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="relative z-20 mx-auto -mt-8 max-w-5xl px-5">
        <div ref={statsRef} className={`transition-all duration-700 ${statsVis ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}>
          <div className="grid overflow-hidden rounded-2xl border border-white/80 bg-white/70 shadow-xl shadow-sky-900/10 backdrop-blur md:w-[430px] md:grid-cols-3">
            {stats.map(item => (
              <div key={item.value} className="border-b border-slate-200/60 px-5 py-4 last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0">
                <p className="text-2xl font-extrabold tracking-tight text-slate-950">{item.value}</p>
                <p className="mt-1 text-[11px] font-semibold leading-tight text-slate-600">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-5xl px-5 pb-20 pt-20">
        <div ref={featRef}>
          <div className={`mb-10 text-center transition-all duration-700 ${featVis ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <h2 className="text-3xl font-extrabold tracking-tight">{t('Полезные функции', 'Пайдалы мүмкіндіктер')}</h2>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-slate-500">
              {t('Всё необходимое для запуска и роста бизнеса — в одном месте', 'Бизнесті іске қосу және өсіру үшін қажеттінің барлығы — бір жерде')}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {features.map((f, i) => (
              <div key={f.title} className={`flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-5 transition-all duration-700 hover:shadow-md ${featVis ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`} style={{ transitionDelay: `${i * 100}ms` }}>
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${f.grad}`}><FeatureIcon name={f.icon} /></div>
                <div><h3 className="text-sm font-bold text-slate-900">{f.title}</h3><p className="mt-1 text-xs leading-relaxed text-slate-500">{f.text}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section id="process" className="mx-auto max-w-5xl px-5 pb-20">
        <div ref={procRef}>
          <div className={`transition-all duration-700 ${procVis ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <p className="text-center text-sm font-semibold text-slate-500">{t('Как это работает', 'Қалай жұмыс істейді')}</p>
            <h2 className="mt-1 text-center text-3xl font-extrabold tracking-tight">{t('Простой процесс', 'Қарапайым процесс')}</h2>
          </div>
          <div className="relative mx-auto mt-10 grid max-w-3xl grid-cols-1 gap-8 text-center md:grid-cols-3">
            <svg className="pointer-events-none absolute left-[14%] right-[14%] top-9 hidden h-10 w-[72%] md:block" viewBox="0 0 560 44" fill="none" aria-hidden="true">
              <path d="M4 24C72 7 127 7 184 23C241 39 296 39 374 21C438 6 497 9 556 25" stroke="url(#pl)" strokeWidth="2.2" strokeLinecap="round" />
              <defs><linearGradient id="pl" x1="4" y1="22" x2="556" y2="22" gradientUnits="userSpaceOnUse"><stop stopColor="#DCEAF0" stopOpacity="0" /><stop offset="0.15" stopColor="#7FAFB8" /><stop offset="0.5" stopColor="#5F9EAA" /><stop offset="0.85" stopColor="#7FAFB8" /><stop offset="1" stopColor="#DCEAF0" stopOpacity="0" /></linearGradient></defs>
            </svg>
            {process.map((step, index) => (
              <div key={step.title} className={`transition-all duration-700 ${procVis ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`} style={{ transitionDelay: `${index * 180}ms` }}>
                <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl">
                  <img src={step.img} alt={step.title} className="h-full w-full object-contain" />
                </div>
                <p className="mt-5 text-sm font-extrabold text-slate-900">{index + 1}. {step.title}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="pricing" className="mx-auto max-w-5xl px-5 pb-8">
        <div ref={ctaRef} className={`flex flex-col items-start justify-between gap-5 rounded-2xl border border-white/90 bg-gradient-to-r from-white/85 to-cyan-100/80 p-5 shadow-xl shadow-sky-900/10 backdrop-blur transition-all duration-700 md:flex-row md:items-center ${ctaVis ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]'}`}>
          <div>
            <h2 className="text-xl font-extrabold leading-tight">{t('Готовы автоматизировать свой бизнес?', 'Бизнесіңізді автоматтандыруға дайынсыз ба?')}</h2>
            <p className="text-lg font-bold text-slate-800">{t('Начните с Boteke сегодня.', 'Boteke-мен бүгін бастаңыз.')}</p>
          </div>
          <Link to="/register" className="w-full rounded-2xl bg-gradient-to-r from-blue-700 to-cyan-400 px-7 py-3.5 text-center text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 md:w-auto">
            {t('Создайте своего бота бесплатно', 'Ботыңызды тегін жасаңыз')}
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer id="faq" className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-5 px-5 py-8 md:flex-row">
        <Logo />
        <div className="flex flex-wrap justify-center gap-8 text-sm font-semibold text-slate-600">
          {[t('О нас','Біз туралы'), t('Блог','Блог'), t('Контакты','Байланыс'), t('Условия','Шарттар')].map(item => (
            <a key={item} href="#" className="transition hover:text-blue-700">{item}</a>
          ))}
        </div>
        <LangToggle />
      </footer>
    </main>
  )
}
