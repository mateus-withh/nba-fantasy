import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Position, ScoringWeights } from '@/types'

export interface ScoringBonuses {
  three_pm: number
  double_double: number
  triple_double: number
  starts_on: string
}

interface ScoringState {
  weights: ScoringWeights[]
  bonuses: ScoringBonuses | null
  load: () => Promise<void>
  save: (rows: ScoringWeights[]) => Promise<string | null>
  saveBonuses: (b: ScoringBonuses) => Promise<string | null>
}

const ORDER: Position[] = ['PG', 'SG', 'SF', 'PF', 'C']

export const useScoring = create<ScoringState>((set, get) => ({
  weights: [],
  bonuses: null,

  load: async () => {
    const [{ data }, bon] = await Promise.all([
      supabase.from('scoring_weights').select('*'),
      supabase.from('scoring_bonuses').select('*').maybeSingle(),
    ])
    const b = bon.data as ScoringBonuses | null
    if (b) {
      set({
        bonuses: {
          three_pm: Number(b.three_pm),
          double_double: Number(b.double_double),
          triple_double: Number(b.triple_double),
          starts_on: b.starts_on,
        },
      })
    }
    const rows = ((data as ScoringWeights[] | null) ?? []).map((w) => ({
      position: w.position,
      points: Number(w.points),
      rebounds: Number(w.rebounds),
      assists: Number(w.assists),
      steals: Number(w.steals),
      blocks: Number(w.blocks),
      turnovers: Number(w.turnovers),
    }))
    set({ weights: rows.sort((a, b) => ORDER.indexOf(a.position) - ORDER.indexOf(b.position)) })
  },

  save: async (rows) => {
    const results = await Promise.all(
      rows.map(({ position, ...w }) => supabase.from('scoring_weights').update(w).eq('position', position)),
    )
    if (results.some((r) => r.error)) return 'Não foi possível salvar. Tente de novo.'
    await get().load()
    return null
  },

  saveBonuses: async (b) => {
    const { error } = await supabase.from('scoring_bonuses').update(b).eq('id', true)
    if (error) return 'Não foi possível salvar os bônus. Tente de novo.'
    await get().load()
    return null
  },
}))
