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
  onlyFree: false,
  canAfford: false,
  minPrice: '',
  maxPrice: '',
  sort: 'name',
  setPos: (pos) => set({ pos }),
  setQ: (q) => set({ q }),
  setTeam: (team) => set({ team }),
  setOnlyFree: (onlyFree) => set({ onlyFree }),
  setCanAfford: (canAfford) => set({ canAfford }),
  setMinPrice: (minPrice) => set({ minPrice }),
  setMaxPrice: (maxPrice) => set({ maxPrice }),
  setSort: (sort) => set({ sort }),
}))
