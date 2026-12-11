import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { useHistory } from '@/store/history'
import { usePlayers } from '@/store/players'
import { usePrices } from '@/store/prices'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import { useTeams } from '@/store/teams'
import { useGames } from '@/store/games'

// Cada tabela do jogo e o que recarregar quando ela muda
const RELOAD: Record<string, () => Promise<void>> = {
  roster_slots: () => useRoster.getState().load(),
  wallets: () => useRoster.getState().load(),
  bids: () => useBids.getState().load(),
  rounds: () => useRounds.getState().load(),
  round_scores: () => useRounds.getState().loadAllScores(),
  players: () => usePlayers.getState().load(),
  price_history: () => usePrices.getState().load(),
  transactions: () => useHistory.getState().load(),
  teams: () => useTeams.getState().load(),
  player_transfers: () => useTeams.getState().load(),
  games: () => useGames.getState().load(),
  app_settings: () => useGames.getState().load(),
  game_logs: () => useRounds.getState().reloadOwners(),
  ownership_periods: () => useRounds.getState().reloadOwners(),
}

export default function RealtimeSync() {
  const uid = useAuth((s) => s.session?.user.id)

  useEffect(() => {
    if (!uid) return

    const pending = new Set<string>()
    let timer: ReturnType<typeof setTimeout> | undefined

    const flush = () => {
      const tables = [...pending]
      pending.clear()
      tables.forEach((t) => void RELOAD[t]())
    }

    const channel = supabase.channel('app-changes')
    for (const table of Object.keys(RELOAD)) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        pending.add(table)
        clearTimeout(timer)
        timer = setTimeout(flush, 300)
      })
    }
    channel.subscribe()

    // Celular dorme e perde eventos: ao voltar para a aba, recarrega tudo
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      Object.keys(RELOAD).forEach((t) => pending.add(t))
      flush()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [uid])

  return null
}
