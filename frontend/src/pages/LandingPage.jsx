import { Link } from 'react-router-dom'

/* ── Logo ─────────────────────────────────────────────── */
function Logo() {
  return (
    <div className="flex items-center gap-2">
      <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
        <span className="text-white text-base">🤖</span>
      </div>
      <span className="font-bold text-slate-900 text-lg tracking-tight">Boteke</span>
    </div>
  )
}

/* ── Phone mockup ─────────────────────────────────────── */
function PhoneMockup() {
  return (
    <div className="relative w-[280px] h-[520px] flex-shrink-0">
      {/* glow */}
      <div className="absolute inset-0 bg-blue-400/20 blur-3xl rounded-full scale-110 -z-10" />
      {/* frame */}
      <div className="w-full h-full bg-slate-900 rounded-[2.5rem] shadow-xl border-4 border-slate-800 overflow-hidden flex flex-col">
        {/* status bar */}
        <div className="bg-slate-900 flex justify-between items-center px-5 pt-3 pb-1">
          <span className="text-white text-[11px] font-medium">9:41</span>
          <span className="text-white text-[11px]">◆ ◆ ◆</span>
        </div>
        {/* telegram header */}
        <div className="bg-[#2AABEE] px-4 py-2.5 flex items-center gap-3">
          <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-sm">💅</div>
          <div>
            <p className="text-white text-xs font-semibold">Beauty Studio Bot</p>
            <p className="text-white/70 text-[10px]">бот</p>
          </div>
        </div>
        {/* chat */}
        <div className="flex-1 bg-[#e5ddd5] p-3 flex flex-col justify-end gap-2">
          <div className="bg-white rounded-xl rounded-tl-none p-3 max-w-[85%] shadow-sm">
            <p className="text-[11px] text-slate-700 leading-relaxed">Добро пожаловать в Beauty Studio! Выберите услугу 💄</p>
          </div>
          <div className="flex flex-col gap-1.5 w-full">
            {['💅 Маникюр', '💇 Стрижка', '📅 Записаться', '📞 Контакты'].map((b) => (
              <button key={b} className="w-full text-[11px] py-2 px-3 bg-[#2AABEE]/90 text-white rounded-lg text-center">{b}</button>
            ))}
          </div>
        </div>
        {/* input */}
        <div className="bg-[#f0f0f0] px-3 py-2 flex items-center gap-2 border-t border-gray-200">
          <div className="flex-1 bg-white rounded-full px-3 py-1.5">
            <span className="text-[10px] text-gray-400">Сообщение...</span>
          </div>
          <div className="w-7 h-7 bg-[#2AABEE] rounded-full flex items-center justify-center">
            <span className="text-white text-xs">↑</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── Bot builder preview card ─────────────────────────── */
function BuilderPreview() {
  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 p-4 w-64 text-xs">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
        <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
        <div className="w-2.5 h-2.5 rounded-full bg-green-400" />
        <span className="text-slate-400 ml-1">Конструктор бота</span>
      </div>
      <div className="space-y-1.5">
        {[
          { icon: '👋', label: 'Приветствие', color: 'bg-blue-50 text-blue-600' },
          { icon: '🔘', label: 'Кнопки меню',  color: 'bg-purple-50 text-purple-600' },
          { icon: '📋', label: 'Форма заявки', color: 'bg-green-50 text-green-600' },
          { icon: '✅', label: 'Финальное сообщение', color: 'bg-orange-50 text-orange-600' },
        ].map((item) => (
          <div key={item.label} className={`flex items-center gap-2 px-2.5 py-2 rounded-lg ${item.color}`}>
            <span>{item.icon}</span>
            <span className="font-medium">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Main landing ─────────────────────────────────────── */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">

      {/* ── Navbar ── */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Logo />
          <div className="hidden md:flex items-center gap-8">
            {['Возможности', 'Как это работает', 'Тарифы', 'FAQ'].map((item) => (
              <a key={item} href={`#${item}`} className="text-sm text-slate-600 hover:text-slate-900 transition-colors">{item}</a>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors">Войти</Link>
            <Link to="/register" className="btn-primary text-sm">Попробовать бесплатно</Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="pt-32 pb-24 px-6">
        <div className="max-w-6xl mx-auto flex items-center gap-16">
          {/* Left */}
          <div className="flex-1 min-w-0">
            <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
              <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
              Запустите бота за 10 минут
            </div>
            <h1 className="text-5xl font-extrabold text-slate-900 leading-[1.12] tracking-tight mb-6">
              Создайте Telegram-бота<br />
              для заявок{' '}
              <span className="text-blue-600">без программиста</span>
            </h1>
            <p className="text-lg text-slate-500 leading-relaxed mb-8 max-w-lg">
              Запустите бота за минуты и получайте заявки от клиентов. Никакого кода — только простой визуальный конструктор.
            </p>
            <div className="flex items-center gap-4 mb-12">
              <Link to="/register" className="btn-primary px-7 py-3.5 text-base rounded-2xl shadow-lg shadow-blue-500/25">
                Создать Бота Бесплатно
              </Link>
              <a href="#how" className="btn-secondary px-7 py-3.5 text-base rounded-2xl">
                Как это работает →
              </a>
            </div>
            {/* Stats */}
            <div className="flex items-center gap-8">
              {[
                { value: '500+', label: 'Ботов создано' },
                { value: '12k+', label: 'Заявок в месяц' },
                { value: '200+', label: 'Бизнесов' },
              ].map((s) => (
                <div key={s.label}>
                  <p className="text-2xl font-bold text-slate-900">{s.value}</p>
                  <p className="text-sm text-slate-400">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right */}
          <div className="hidden lg:flex items-center gap-6 flex-shrink-0">
            <BuilderPreview />
            <PhoneMockup />
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="Возможности" className="py-24 bg-slate-50 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-slate-900 mb-4">Всё что нужно бизнесу</h2>
            <p className="text-slate-500 text-lg">Создайте полноценного Telegram-бота без единой строчки кода</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: '⚙️', title: 'Конструктор Бота', desc: 'Визуальный редактор кнопок, форм и сценариев. Перетаскивайте блоки и настраивайте за минуты.' },
              { icon: '📋', title: 'Приём заявок', desc: 'Все заявки сохраняются в личном кабинете. Управляйте статусами и добавляйте комментарии.' },
              { icon: '🔔', title: 'Уведомления', desc: 'Мгновенные уведомления о новых заявках прямо в Telegram. Никогда не пропустите клиента.' },
              { icon: '📊', title: 'Аналитика', desc: 'Отслеживайте количество заявок, конверсию и популярные услуги в наглядных дашбордах.' },
            ].map((f) => (
              <div key={f.title} className="card p-6 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-2xl mb-4">{f.icon}</div>
                <h3 className="font-semibold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-slate-900 mb-4">Как это работает</h2>
            <p className="text-slate-500 text-lg">Три простых шага до работающего Telegram-бота</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { step: '1', title: 'Создайте бота', desc: 'Зарегистрируйтесь и создайте проект. Выберите шаблон для вашей сферы или начните с чистого листа.' },
              { step: '2', title: 'Подключите Telegram', desc: 'Создайте бота в BotFather, вставьте токен в наш сервис — и он сразу начнёт работать.' },
              { step: '3', title: 'Получайте заявки', desc: 'Клиенты пишут боту, заполняют формы, вы получаете заявки в личном кабинете и в Telegram.' },
            ].map((s) => (
              <div key={s.step} className="flex gap-5">
                <div className="w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-bold text-lg flex-shrink-0 mt-1">
                  {s.step}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 mb-2 text-lg">{s.title}</h3>
                  <p className="text-slate-500 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Business types ── */}
      <section className="py-16 bg-slate-50 px-6">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-center text-3xl font-bold text-slate-900 mb-12">Для вашего бизнеса</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            {[
              { icon: '💅', label: 'Красота' },
              { icon: '🚗', label: 'Автомойка' },
              { icon: '🦷', label: 'Стоматология' },
              { icon: '📚', label: 'Курсы' },
              { icon: '🔧', label: 'Ремонт' },
              { icon: '⚖️', label: 'Юристы' },
              { icon: '🏠', label: 'Агентства' },
            ].map((b) => (
              <div key={b.label} className="card p-4 flex flex-col items-center gap-2 hover:border-blue-200 hover:shadow-md transition-all cursor-default">
                <span className="text-3xl">{b.icon}</span>
                <span className="text-xs font-medium text-slate-600">{b.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-24 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="bg-blue-600 rounded-3xl p-12 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-blue-700 opacity-60" />
            <div className="relative">
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6">✈️</div>
              <h2 className="text-3xl font-bold text-white mb-4">Запустите бота уже сегодня</h2>
              <p className="text-blue-100 mb-8 text-lg">Бесплатно. Без кода. Без сложных настроек.</p>
              <Link to="/register" className="inline-flex items-center gap-2 bg-white text-blue-600 font-bold px-8 py-4 rounded-2xl hover:bg-blue-50 transition-colors text-base shadow-lg">
                Создать Бота Бесплатно →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-100 py-10 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <Logo />
          <p className="text-sm text-slate-400">© 2026 Boteke. Все права защищены.</p>
          <div className="flex gap-6">
            {['Политика', 'Условия', 'FAQ'].map((l) => (
              <a key={l} href="#" className="text-sm text-slate-400 hover:text-slate-600 transition-colors">{l}</a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
