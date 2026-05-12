import useLangStore from '../store/langStore'

export function useT() {
  const lang = useLangStore(s => s.lang)
  return (ru, kz) => lang === 'kz' ? (kz ?? ru) : ru
}
