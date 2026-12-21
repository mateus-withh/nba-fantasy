import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { GameInput } from '@/lib/schedule'
import { marketState } from '@/lib/market'
import type { MarketMode } from '@/lib/market'
import { DEFAULT_ECONOMY } from '@/lib/economy'
import type { Economy } from '@/lib/economy'
import type { Game } from '@/types'

interface GamesState {
  games: Game[]
  tz: string
  mode: MarketMode
  eco: Economy
  saveEconomy: (eco: Economy) => Promise<string | null>
  load: () => Promise<void>
  setMode: (mode: MarketMode) => Promise<string | null>
  importMany: (rows: GameInput[]) => Promise<string | null>
}

export const useGames = create<GamesState>((set, get) => ({
  games: [],
  tz: 'America/New_York',
  mode: 'auto',
  eco: DEFAULT_ECONOMY,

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
    const { data } = await supabase.from('app_settings').select('*').eq('id', true).maybeSingle()
    const cfg = data as ({ tipoff_tz?: string; market_mode?: MarketMode } & Partial<Economy>) | null
    set({
      games: all,
      tz: cfg?.tipoff_tz ?? get().tz,
      mode: cfg?.market_mode ?? 'auto',
      eco: {
        income_per_point: Number(cfg?.income_per_point ?? DEFAULT_ECONOMY.income_per_point),
        income_cap: Number(cfg?.income_cap ?? DEFAULT_ECONOMY.income_cap),
        income_over_factor: Number(cfg?.income_over_factor ?? DEFAULT_ECONOMY.income_over_factor),
        buy_fee_pct: Number(cfg?.buy_fee_pct ?? DEFAULT_ECONOMY.buy_fee_pct),
        catchup_pct: Number(cfg?.catchup_pct ?? DEFAULT_ECONOMY.catchup_pct),
        catchup_cap: Number(cfg?.catchup_cap ?? DEFAULT_ECONOMY.catchup_cap),
        catchup_min_gap: Number(cfg?.catchup_min_gap ?? DEFAULT_ECONOMY.catchup_min_gap),
      },
    })
  },

  setMode: async (mode) => {
    const { error } = await supabase.from('app_settings').update({ market_mode: mode }).eq('id', true)
    if (error) return 'Não foi possível mudar o mercado. Rode o fase15.sql no Supabase.'
    set({ mode })
    return null
  },

  saveEconomy: async (eco) => {
    const { error } = await supabase.from('app_settings').update(eco).eq('id', true)
    if (error) return 'Não foi possível salvar. Rode o fase17.sql no Supabase.'
    set({ eco })
    return null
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

/** Estado do mercado agora (fechado do 1º jogo do dia até 3h depois do último), atualizado a cada 30s */
export function useMarket() {
  const games = useGames((s) => s.games)
  const tz = useGames((s) => s.tz)
  const mode = useGames((s) => s.mode)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(i)
  }, [])
  return useMemo(() => marketState(games, tz, new Date(now), mode), [games, tz, mode, now])
}
