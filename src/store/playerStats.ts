import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { RoundStat } from '@/types'

interface PlayerStatsState {
  stats: RoundStat[]
  load: (playerId: string) => Promise<void>
}

export const usePlayerStats = create<PlayerStatsState>((set) => ({
  stats: [],
  load: async (playerId) => {
    const { data } = await supabase.from('round_stats').select('*').eq('player_id', playerId)
    set({ stats: ((data as RoundStat[] | null) ?? []).map((s) => ({ ...s, fantasy: Number(s.fantasy) })) })
  },
}))
