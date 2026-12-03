import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { PriceChange, ValuationSettings } from '@/types'

interface PricesState {
  changes: PriceChange[]
  settings: ValuationSettings | null
  load: () => Promise<void>
  loadSettings: () => Promise<void>
  saveSettings: (s: ValuationSettings) => Promise<string | null>
}

// Última variação de cada jogador (as mudanças chegam da mais recente para a mais antiga)
export function lastDeltas(changes: PriceChange[]) {
  const map = new Map<string, number>()
  for (const c of changes) {
    if (!map.has(c.player_id)) map.set(c.player_id, c.new_price - c.old_price)
  }
  return map
}

export const usePrices = create<PricesState>((set, get) => ({
  changes: [],
  settings: null,

  load: async () => {
    const { data } = await supabase.from('price_history').select('*').order('created_at', { ascending: false })
    set({ changes: (data as PriceChange[] | null) ?? [] })
  },

  loadSettings: async () => {
    const { data } = await supabase.from('valuation_settings').select('*').maybeSingle()
    set({ settings: (data as ValuationSettings | null) ?? null })
  },

  saveSettings: async (s) => {
    const { error } = await supabase.from('valuation_settings').update(s).eq('id', true)
    if (error) return 'Não foi possível salvar. Tente de novo.'
    await get().loadSettings()
    return null
  },
}))
