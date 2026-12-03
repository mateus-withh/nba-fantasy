import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { message } from '@/store/roster'
import { usePlayers } from '@/store/players'
import { usePrices } from '@/store/prices'
import type { StatInput } from '@/lib/importStats'
import type { Round, RoundScore, RoundStat } from '@/types'

export function isMarketOpen(rounds: Round[]) {
  const now = Date.now()
  return !rounds.some((r) => r.status !== 'closed' && new Date(r.lock_at).getTime() <= now)
}

export function roundStatus(r: Round) {
  if (r.status === 'closed') return 'Fechada'
  return new Date(r.lock_at).getTime() <= Date.now() ? 'Em andamento' : 'Mercado aberto'
}

interface RoundsState {
  rounds: Round[]
  stats: RoundStat[]
  scores: RoundScore[]
  allScores: RoundScore[]
  load: () => Promise<void>
  loadRound: (id: string) => Promise<void>
  loadAllScores: () => Promise<void>
  createRound: (input: { number: number; starts_on: string; lock_at: string }) => Promise<string | null>
  saveStats: (roundId: string, rows: StatInput[]) => Promise<string | null>
  closeRound: (id: string) => Promise<string | null>
  recalc: (id: string) => Promise<string | null>
}

const FAIL = 'Não foi possível salvar. Tente de novo.'

export const useRounds = create<RoundsState>((set, get) => ({
  rounds: [],
  stats: [],
  scores: [],
  allScores: [],

  load: async () => {
    const { data } = await supabase.from('rounds').select('*').order('number', { ascending: false })
    set({ rounds: (data as Round[] | null) ?? [] })
  },

  loadRound: async (id) => {
    const [st, sc] = await Promise.all([
      supabase.from('round_stats').select('*').eq('round_id', id),
      supabase.from('round_scores').select('*').eq('round_id', id),
    ])
    set({
      stats: ((st.data as RoundStat[] | null) ?? []).map((s) => ({ ...s, fantasy: Number(s.fantasy) })),
      scores: ((sc.data as RoundScore[] | null) ?? []).map((s) => ({ ...s, fantasy: Number(s.fantasy) })),
    })
  },

  loadAllScores: async () => {
    const { data } = await supabase.from('round_scores').select('*')
    set({ allScores: ((data as RoundScore[] | null) ?? []).map((s) => ({ ...s, fantasy: Number(s.fantasy) })) })
  },

  createRound: async (input) => {
    const { error } = await supabase.from('rounds').insert(input)
    if (error) return error.code === '23505' ? 'Já existe uma rodada com esse número.' : FAIL
    await get().load()
    return null
  },

  saveStats: async (roundId, rows) => {
    const { error } = await supabase
      .from('round_stats')
      .upsert(rows.map((r) => ({ ...r, round_id: roundId })), { onConflict: 'round_id,player_id' })
    if (error) return FAIL
    await get().loadRound(roundId)
    return null
  },

  closeRound: async (id) => {
    const { error } = await supabase.rpc('close_round', { p_round: id })
    await Promise.all([get().load(), get().loadRound(id), get().loadAllScores(), usePlayers.getState().load(), usePrices.getState().load()])
    return error ? message(error) : null
  },

  recalc: async (id) => {
    const { error } = await supabase.rpc('recalc_round', { p_round: id })
    await Promise.all([get().loadRound(id), get().loadAllScores()])
    return error ? message(error) : null
  },
}))
