import { create } from 'zustand'
import type { Position } from '@/types'

// Filtros do mercado ficam guardados enquanto o app está aberto:
// ao abrir um jogador e voltar, a busca continua como estava.
interface FiltersState {
  pos: Position | 'ALL'
  q: string
  team: string
  onlyFree: boolean
  canAfford: boolean
  minPrice: string
  maxPrice: string
  sort: string
  page: number
  view: 'cards' | 'table'
  setPage: (v: number) => void
  setView: (v: 'cards' | 'table') => void
  setPos: (v: Position | 'ALL') => void
  setQ: (v: string) => void
  setTeam: (v: string) => void
  setOnlyFree: (v: boolean) => void
  setCanAfford: (v: boolean) => void
  setMinPrice: (v: string) => void
  setMaxPrice: (v: string) => void
  setSort: (v: string) => void
}

export const useMarketFilters = create<FiltersState>((set) => ({
  pos: 'ALL',
  q: '',
  team: '',
  onlyFree: true,
  canAfford: false,
  minPrice: '',
  maxPrice: '',
  sort: 'avg',
  page: 1,
  view: 'cards',
  setPage: (page) => set({ page }),
  setView: (view) => set({ view, page: 1 }),
  // Mudar qualquer filtro volta para a primeira página
  setPos: (pos) => set({ pos, page: 1 }),
  setQ: (q) => set({ q, page: 1 }),
  setTeam: (team) => set({ team, page: 1 }),
  setOnlyFree: (onlyFree) => set({ onlyFree, page: 1 }),
  setCanAfford: (canAfford) => set({ canAfford, page: 1 }),
  setMinPrice: (minPrice) => set({ minPrice, page: 1 }),
  setMaxPrice: (maxPrice) => set({ maxPrice, page: 1 }),
  setSort: (sort) => set({ sort, page: 1 }),
}))
