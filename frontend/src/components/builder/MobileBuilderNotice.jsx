import { Bot } from 'lucide-react'

export function MobileBuilderNotice() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 text-center lg:hidden">
      <div className="max-w-sm">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 text-blue-600">
          <Bot size={28} />
        </div>
        <h2 className="text-lg font-bold text-slate-950">Откройте конструктор на компьютере</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Графовый редактор требует большого экрана для работы с блоками, связями и настройками.
        </p>
      </div>
    </div>
  )
}
