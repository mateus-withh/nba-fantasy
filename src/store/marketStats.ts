import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { addDays, todayISO } from '@/lib/schedule'
import { EXTRA_COLS, summarize, toExtras } from '@/lib/shooting'
import type { ShotSummary } from '@/lib/shooting'

export interface MarketStat {
  games: number
  /** fantasy por jogo, em todas as rodadas (a mesma média do elenco) */
  avg: number | null
  pts: number | null
  reb: number | null
  ast: number | null
  /** últimos jogos lançados (mais novo primeiro), com a data */
  last: { date: string; fantasy: number }[]
  /** minutos e arremessos dos últimos 5 jogos lançados com esses dados (null = sem dado) */
  shots: ShotSummary | null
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
        shots: null,
      })
    }
    for (const l of logs) {
      const cur = out.get(l.player_id)
      if (cur && cur.last.length < 3) cur.last.push({ date: l.game_date, fantasy: Number(l.fantasy) })
    }
    // Minutos e arremessos: consulta à parte, para não quebrar o resto antes do SQL da fase 21
    const ex = await fetchAll<Record<string, unknown>>((a, b) =>
      supabase
        .from('game_logs')
        .select(`player_id,game_date,points,fantasy,${EXTRA_COLS}`)
        .gte('game_date', addDays(todayISO(), -60))
        .order('game_date', { ascending: false })
        .range(a, b),
    )
    const per = new Map<string, ReturnType<typeof toExtras>[]>()
    for (const r of ex) {
      const g = toExtras(r)
      if (g.minutes == null && g.fga == null && g.fg3a == null) continue
      const list = per.get(String(r.player_id)) ?? []
      if (list.length < 5) list.push(g)
      per.set(String(r.player_id), list)
    }
    for (const [id, list] of per) {
      const cur = out.get(id)
      if (cur) cur.shots = summarize(list)
    }
    set({ byPlayer: out, loaded: true })
  },
}))
