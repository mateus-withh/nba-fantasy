import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { EXTRA_COLS, toExtras } from '@/lib/shooting'
import type { GameExtras } from '@/lib/shooting'
import type { GameOwner, RoundStat } from '@/types'

interface PlayerStatsState {
  stats: RoundStat[]
  recent: GameOwner[]
  /** todos os jogos lançados do jogador (mais novo primeiro), com as estatísticas extras quando existem */
  logs: GameExtras[]
  loadLogs: (playerId: string) => Promise<void>
  loadRecent: (playerId: string) => Promise<void>
  load: (playerId: string) => Promise<void>
}

export const usePlayerStats = create<PlayerStatsState>((set) => ({
  stats: [],
  recent: [],
  logs: [],
  loadLogs: async (playerId) => {
    set({ logs: [] })
    const run = (cols: string) =>
      supabase.from('game_logs').select(cols).eq('player_id', playerId).order('game_date', { ascending: false })
    const base = 'game_date,points,fantasy'
    let res: { data: unknown; error: unknown } = await run(`${base},${EXTRA_COLS}`)
    // Antes do SQL da fase 21 as colunas extras não existem: cai para as colunas básicas
    if (res.error) res = await run(base)
    set({ logs: ((res.data as Record<string, unknown>[] | null) ?? []).map(toExtras) })
  },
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
