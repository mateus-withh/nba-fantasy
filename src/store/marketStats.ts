import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { addDays, todayISO } from '@/lib/schedule'

export interface MarketStat {
  games: number
  /** fantasy por jogo, em todas as rodadas (a mesma média do elenco) */
  avg: number | null
  pts: number | null
  reb: number | null
  ast: number | null
  /** últimos jogos lançados (mais novo primeiro), com a data */
  last: { date: string; fantasy: number }[]
}

interface State {
  byPlayer: Map<string, MarketStat>
  loaded: boolean
  load: () => Promise<void>
}

const PAGE = 1000

// O Supabase devolve no máximo 1000 linhas por consulta: busca em páginas
async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data } = await build(from, from + PAGE - 1)
    if (!data) break
    out.push(...data)
    if (data.length < PAGE) break
  }
  return out
}

interface StatRow {
  player_id: string
  games: number
  points: number
  rebounds: number
  assists: number
  fantasy: number
}
interface LogRow {
  player_id: string
  game_date: string
  fantasy: number
}

export const useMarketStats = create<State>((set) => ({
  byPlayer: new Map(),
  loaded: false,
  load: async () => {
    const since = addDays(todayISO(), -30)
    const [stats, logs] = await Promise.all([
      fetchAll<StatRow>((a, b) =>
        supabase.from('round_stats').select('player_id,games,points,rebounds,assists,fantasy').range(a, b),
      ),
      fetchAll<LogRow>((a, b) =>
        supabase
          .from('game_logs')
          .select('player_id,game_date,fantasy')
          .gte('game_date', since)
          .order('game_date', { ascending: false })
          .range(a, b),
      ),
    ])

    const acc = new Map<string, { g: number; f: number; p: number; r: number; a: number }>()
    for (const s of stats) {
      const x = acc.get(s.player_id) ?? { g: 0, f: 0, p: 0, r: 0, a: 0 }
      x.g += Number(s.games)
      x.f += Number(s.fantasy)
      x.p += Number(s.points)
      x.r += Number(s.rebounds)
      x.a += Number(s.assists)
      acc.set(s.player_id, x)
    }
    const out = new Map<string, MarketStat>()
    for (const [id, x] of acc) {
      out.set(id, {
        games: x.g,
        avg: x.g ? x.f / x.g : null,
        pts: x.g ? x.p / x.g : null,
        reb: x.g ? x.r / x.g : null,
        ast: x.g ? x.a / x.g : null,
        last: [],
      })
    }
    for (const l of logs) {
      const cur = out.get(l.player_id)
      if (cur && cur.last.length < 3) cur.last.push({ date: l.game_date, fantasy: Number(l.fantasy) })
    }
    set({ byPlayer: out, loaded: true })
  },
}))
