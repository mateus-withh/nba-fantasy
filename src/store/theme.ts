import { create } from 'zustand'

export type Theme = 'light' | 'dark'
const KEY = 'fantasy-theme'

function initial(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'light' || v === 'dark') return v
  } catch {
    /* sem acesso ao armazenamento: segue o padrão */
  }
  return 'light'
}

function apply(t: Theme) {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0b1020' : '#f4f6fb')
}

export const useTheme = create<{ theme: Theme; toggle: () => void }>((set, get) => ({
  theme: initial(),
  toggle: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* ignora */
    }
    apply(next)
    set({ theme: next })
  },
}))

apply(useTheme.getState().theme)
