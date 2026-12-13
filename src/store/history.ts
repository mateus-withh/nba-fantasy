import { useEffect } from 'react'
import { create } from 'zustand'
import { rebuyFree } from '@/lib/economy'
import { useRoster } from '@/store/roster'
import { supabase } from '@/lib/supabase'
import type { TransactionRow } from '@/types'

interface HistoryState {
  transactions: TransactionRow[]
  load: () => Promise<void>
}

export const useHistory = create<HistoryState>((set) => ({
  transactions: [],
  load: async () => {
    const { data } = await supabase
      .from('transactions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300)
    set({ transactions: (data as TransactionRow[] | null) ?? [] })
  },
}))

/** Diz se a compra desse jogador sai sem taxa (recompra em até 24h). Recarrega o extrato quando o elenco muda. */
export function useRebuyFree(me: string | undefined) {
  const transactions = useHistory((s) => s.transactions)
  const load = useHistory((s) => s.load)
  const slotCount = useRoster((s) => s.slots.length)
  useEffect(() => {
    void load()
  }, [load, slotCount])
  return (playerId: string) => rebuyFree(transactions, me, playerId)
}
