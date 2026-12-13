import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Profile, RosterSlot, SlotKey, Wallet } from '@/types'

interface RosterState {
  profiles: Pick<Profile, 'id' | 'display_name'>[]
  wallets: Wallet[]
  slots: RosterSlot[]
  error: string | null
  load: () => Promise<void>
  buy: (playerId: string, slot: SlotKey) => Promise<string | null>
  sell: (slot: SlotKey) => Promise<string | null>
  move: (from: SlotKey, to: SlotKey) => Promise<string | null>
}

export function message(e: { code?: string; message: string }) {
  if (e.code === 'P0001') return e.message
  if (e.code === '23505') return 'Esse jogador acabou de ser comprado por outro usuário.'
  return 'Não foi possível concluir. Tente de novo.'
}

export const useRoster = create<RosterState>((set, get) => ({
  profiles: [],
  wallets: [],
  slots: [],
  error: null,

  load: async () => {
    const [pr, wa, sl] = await Promise.all([
      supabase.from('profiles').select('id, display_name').order('display_name'),
      supabase.from('wallets').select('*'),
      supabase.from('roster_slots').select('*'),
    ])
    set({
      profiles: (pr.data as RosterState['profiles'] | null) ?? [],
      wallets: (wa.data as Wallet[] | null) ?? [],
      slots: (sl.data as RosterSlot[] | null) ?? [],
      error: pr.error || wa.error || sl.error ? 'Não foi possível carregar o elenco.' : null,
    })
  },

  buy: async (playerId, slot) => {
    const { error } = await supabase.rpc('buy_player', { p_player: playerId, p_slot: slot })
    await get().load()
    return error ? message(error) : null
  },

  move: async (from, to) => {
    const { error } = await supabase.rpc('move_slot', { p_from: from, p_to: to })
    await get().load()
    return error ? message(error) : null
  },

  sell: async (slot) => {
    const { error } = await supabase.rpc('sell_player', { p_slot: slot })
    await get().load()
    return error ? message(error) : null
  },
}))
