import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { GameInput } from '@/lib/schedule'
import type { Game } from '@/types'

interface GamesState {
  games: Game[]
  load: () => Promise<void>
  importMany: (rows: GameInput[]) => Promise<string | null>
}

export const useGames = create<GamesState>((set, get) => ({
  games: [],

  load: async () => {
    const all: Game[] = []
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase
        .from('games')
        .select('*')
        .order('game_date')
        .order('id')
        .range(from, from + 999)
      all.push(...((data as Game[] | null) ?? []))
      if (!data || data.length < 1000) break
    }
    set({ games: all })
  },

  importMany: async (rows) => {
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await supabase
        .from('games')
        .upsert(rows.slice(i, i + 500), { onConflict: 'game_date,home,away' })
      if (error) return 'Não foi possível salvar o calendário. Tente de novo.'
    }
    await get().load()
    return null
  },
}))
