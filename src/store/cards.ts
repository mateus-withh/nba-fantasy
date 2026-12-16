import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { buildCards } from '@/lib/cards'
import type { HighlightCard } from '@/lib/cards'
import type { GameOwner } from '@/types'

interface CardsState {
  cards: HighlightCard[]
  loaded: boolean
  error: string | null
  load: () => Promise<void>
}

export const useCards = create<CardsState>((set) => ({
  cards: [],
  loaded: false,
  error: null,

  load: async () => {
    const rows: GameOwner[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('game_owners')
        .select('round_id, player_id, game_date, points, rebounds, assists, steals, blocks, fantasy, user_id')
        .order('game_date')
        .order('game_log_id')
        .range(from, from + 999)
      if (error) {
        set({ error: 'Não foi possível carregar as cartas.', loaded: true })
        return
      }
      rows.push(...((data as unknown as GameOwner[] | null) ?? []).map((r) => ({ ...r, fantasy: Number(r.fantasy) })))
      if (!data || data.length < 1000) break
    }
    set({ cards: buildCards(rows), loaded: true, error: null })
  },
}))
