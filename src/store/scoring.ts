import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Position, ScoringWeights } from '@/types'

interface ScoringState {
  weights: ScoringWeights[]
  load: () => Promise<void>
  save: (rows: ScoringWeights[]) => Promise<string | null>
}

const ORDER: Position[] = ['PG', 'SG', 'SF', 'PF', 'C']

export const useScoring = create<ScoringState>((set, get) => ({
  weights: [],

  load: async () => {
    const { data } = await supabase.from('scoring_weights').select('*')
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
}))
