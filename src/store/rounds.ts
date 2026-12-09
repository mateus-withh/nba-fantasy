import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { message } from '@/store/roster'
import { usePlayers } from '@/store/players'
import { usePrices } from '@/store/prices'
import type { GameStat } from '@/lib/importStats'
import type { GameOwner, Round, RoundScore, RoundStat } from '@/types'

// O mercado fica aberto o tempo todo: cada jogo pontua para quem era dono na hora dele
export function isMarketOpen(_rounds?: Round[]) {
  return true
}

export function roundStatus(r: Round) {
  return r.status === 'closed' ? 'Fechada' : 'Em andamento'
}

const num = <T extends { fantasy: number }>(rows: T[] | null) => (rows ?? []).map((s) => ({ ...s, fantasy: Number(s.fantasy) }))

interface RoundsState {
  rounds: Round[]
  stats: RoundStat[]
  scores: RoundScore[]
  allScores: RoundScore[]
  owners: GameOwner[]
  ownersRound: string | null
  load: () => Promise<void>
  loadRound: (id: string) => Promise<void>
  loadOwners: (id: string) => Promise<void>
  reloadOwners: () => Promise<void>
  loadAllScores: () => Promise<void>
  createRound: (input: { number: number; starts_on: string }) => Promise<string | null>
  saveGames: (date: string, rows: GameStat[]) => Promise<string | null>
  deleteDay: (roundId: string, date: string) => Promise<string | null>
  closeRound: (id: string) => Promise<string | null>
  recalc: (id: string) => Promise<string | null>
}

const FAIL = 'Não foi possível salvar. Tente de novo.'

export const useRounds = create<RoundsState>((set, get) => ({
  rounds: [],
  stats: [],
  scores: [],
  allScores: [],
  owners: [],
  ownersRound: null,

  load: async () => {
    const { data } = await supabase.from('rounds').select('*').order('number', { ascending: false })
    set({ rounds: (data as Round[] | null) ?? [] })
  },

  loadRound: async (id) => {
    const [st, sc] = await Promise.all([
      supabase.from('round_stats').select('*').eq('round_id', id),
      supabase.from('round_scores').select('*').eq('round_id', id),
      get().loadOwners(id),
    ])
    set({ stats: num(st.data as RoundStat[] | null), scores: num(sc.data as RoundScore[] | null) })
  },

  loadOwners: async (id) => {
    const { data } = await supabase.from('game_owners').select('*').eq('round_id', id)
    set({ owners: num(data as GameOwner[] | null), ownersRound: id })
  },

  reloadOwners: async () => {
    const id = get().ownersRound
    if (id) await get().loadOwners(id)
  },

  loadAllScores: async () => {
    const { data } = await supabase.from('round_scores').select('*')
    set({ allScores: num(data as RoundScore[] | null) })
  },

  createRound: async (input) => {
    // A rodada vai até o fim da semana (domingo à noite); o mercado nunca fecha
    const end = new Date(`${input.starts_on}T23:59:00`)
    end.setDate(end.getDate() + 6)
    const { error } = await supabase.from('rounds').insert({ ...input, lock_at: end.toISOString() })
    if (error) return error.code === '23505' ? 'Já existe uma rodada com esse número.' : FAIL
    await get().load()
    return null
  },

  saveGames: async (date, rows) => {
    const { error } = await supabase
      .from('game_logs')
      .upsert(rows.map((r) => ({ ...r, game_date: date })), { onConflict: 'player_id,game_date' })
    if (error) return error.code === 'P0001' ? error.message : FAIL
    const id = get().ownersRound
    await Promise.all([get().load(), id ? get().loadRound(id) : Promise.resolve()])
    return null
  },

  deleteDay: async (roundId, date) => {
    const { error } = await supabase.from('game_logs').delete().eq('round_id', roundId).eq('game_date', date)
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
