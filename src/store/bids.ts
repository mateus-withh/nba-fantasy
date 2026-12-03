import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { message, useRoster } from '@/store/roster'
import type { Bid, SlotKey } from '@/types'

interface BidsState {
  bids: Bid[]
  load: () => Promise<void>
  placeBid: (playerId: string, amount: number, slot: SlotKey) => Promise<string | null>
  respond: (bidId: string, accept: boolean) => Promise<string | null>
  cancel: (bidId: string) => Promise<string | null>
}

export const useBids = create<BidsState>((set, get) => {
  async function refresh() {
    await Promise.all([get().load(), useRoster.getState().load()])
  }

  return {
    bids: [],

    load: async () => {
      const { data } = await supabase.from('bids').select('*').order('created_at', { ascending: false })
      set({ bids: (data as Bid[] | null) ?? [] })
    },

    placeBid: async (playerId, amount, slot) => {
      const { error } = await supabase.rpc('place_bid', { p_player: playerId, p_amount: amount, p_slot: slot })
      await refresh()
      return error ? message(error) : null
    },

    respond: async (bidId, accept) => {
      const { error } = await supabase.rpc('respond_bid', { p_bid: bidId, p_accept: accept })
      await refresh()
      return error ? message(error) : null
    },

    cancel: async (bidId) => {
      const { error } = await supabase.rpc('cancel_bid', { p_bid: bidId })
      await refresh()
      return error ? message(error) : null
    },
  }
})
