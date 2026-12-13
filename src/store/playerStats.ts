import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { GameOwner, RoundStat } from '@/types'

interface PlayerStatsState {
  stats: RoundStat[]
  recent: GameOwner[]
  loadRecent: (playerId: string) => Promise<void>
  load: (playerId: string) => Promise<void>
}

export const usePlayerStats = create<PlayerStatsState>((set) => ({
  stats: [],
  recent: [],
  // Partidas lançadas no app (mais novas primeiro), com quem era o dono quando começaram
  loadRecent: async (playerId) => {
    const { data } = await supabase
      .from('game_owners')
      .select('*')
      .eq('player_id', playerId)
      .order('game_date', { ascending: false })
      .limit(15)
    set({ recent: ((data as GameOwner[] | null) ?? []).map((g) => ({ ...g, fantasy: Number(g.fantasy) })) })
  },
  load: async (playerId) => {
    const { data } = await supabase.from('round_stats').select('*').eq('player_id', playerId)
    set({ stats: ((data as RoundStat[] | null) ?? []).map((s) => ({ ...s, fantasy: Number(s.fantasy) })) })
  },
}))
