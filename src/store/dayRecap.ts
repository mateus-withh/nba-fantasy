import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { EXTRA_COLS, toExtras } from '@/lib/shooting'
import type { GameExtras } from '@/lib/shooting'
import type { GameOwner } from '@/types'

export interface RecapRow {
  game: GameOwner
  extras: GameExtras | null
}

export interface Recap {
  /** dia do jogo (AAAA-MM-DD) */
  date: string
  rows: RecapRow[]
  total: number
}

interface State {
  recap: Recap | null
  loadedFor: string | null
  load: (userId: string) => Promise<void>
}

/** Último dia com jogos lançados em que o usuário tinha jogadores (donos na hora do jogo). */
export const useDayRecap = create<State>((set, get) => ({
  recap: null,
  loadedFor: null,
  load: async (userId) => {
    if (get().loadedFor === userId) return
    set({ loadedFor: userId })

    const { data } = await supabase
      .from('game_owners')
      .select('*')
      .eq('user_id', userId)
      .order('game_date', { ascending: false })
      .limit(40)
    const all = ((data as GameOwner[] | null) ?? []).map((g) => ({ ...g, fantasy: Number(g.fantasy) }))
    if (all.length === 0) return set({ recap: null })

    const date = all[0].game_date
    const games = all.filter((g) => g.game_date === date)

    // Minutos e arremessos (se o jogo tiver); antes do SQL da fase 21 essa consulta falha e segue sem eles
    const ex = await supabase
      .from('game_logs')
      .select(`player_id,game_date,points,fantasy,${EXTRA_COLS}`)
      .eq('game_date', date)
      .in('player_id', games.map((g) => g.player_id))
    const byPlayer = new Map<string, GameExtras>()
    for (const r of (ex.data as unknown as Record<string, unknown>[] | null) ?? []) {
      byPlayer.set(String(r.player_id), toExtras(r))
    }

    const rows = games
      .map((game) => ({ game, extras: byPlayer.get(game.player_id) ?? null }))
      .sort((a, b) => b.game.fantasy - a.game.fantasy)
    set({ recap: { date, rows, total: rows.reduce((s, r) => s + r.game.fantasy, 0) } })
  },
}))
