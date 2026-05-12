import { Bot } from 'lucide-react'
import { useT } from '../../i18n/useT'

export function MobileBuilderNotice() {
  const t = useT()
  return (
    <div className="flex flex-1 items-center justify-center px-6 text-center lg:hidden">
      <div className="max-w-sm">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 text-blue-600">
          <Bot size={28} />
        </div>
        <h2 className="text-lg font-bold text-slate-950">{t('Откройте конструктор на компьютере', 'Конструкторды компьютерде ашыңыз')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          {t('Графовый редактор требует большого экрана для работы с блоками, связями и настройками.', 'Граф редакторы блоктармен, байланыстармен және параметрлермен жұмыс жасау үшін үлкен экран қажет.')}
        </p>
      </div>
    </div>
  )
}
