import { create } from 'zustand'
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
