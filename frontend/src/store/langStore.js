import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const useLangStore = create(persist(
  (set) => ({
    lang: 'ru',
    setLang: (lang) => set({ lang }),
  }),
  { name: 'boteke-lang' }
))

export default useLangStore
