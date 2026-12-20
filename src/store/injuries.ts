import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

export type InjuryStatus = 'out' | 'doubtful'

export interface Injury {
  player_id: string
  status: InjuryStatus
  detail: string | null
  return_date: string | null
}

interface InjuriesState {
  byPlayer: Map<string, Injury>
  load: () => Promise<void>
}

export const useInjuries = create<InjuriesState>((set) => ({
  byPlayer: new Map(),

  load: async () => {
    const { data } = await supabase.from('player_injuries').select('player_id, status, detail, return_date')
    set({ byPlayer: new Map(((data as Injury[] | null) ?? []).map((i) => [i.player_id, i])) })
  },
}))
