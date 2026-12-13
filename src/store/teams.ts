import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { usePlayers } from '@/store/players'
import type { PlayerTransfer, Team } from '@/types'

interface TeamsState {
  teams: Team[]
  transfers: PlayerTransfer[]
  load: () => Promise<void>
  transfer: (playerId: string, team: string, note: string) => Promise<string | null>
  transferMany: (rows: { player_id: string; team: string; note: string }[]) => Promise<{ error: string | null; count: number }>
}

export const useTeams = create<TeamsState>((set, get) => ({
  teams: [],
  transfers: [],

  load: async () => {
    const [t, tr] = await Promise.all([
      supabase.from('teams').select('*').order('name'),
      supabase.from('player_transfers').select('*').order('moved_at', { ascending: false }),
    ])
    set({
      teams: (t.data as Team[] | null) ?? [],
      transfers: (tr.data as PlayerTransfer[] | null) ?? [],
    })
  },

  transfer: async (playerId, team, note) => {
    const { error } = await supabase.rpc('transfer_player', {
      p_player: playerId,
      p_team: team,
      p_note: note.trim() || null,
    })
    if (error) return error.message || 'Não foi possível transferir. Tente de novo.'
    await Promise.all([usePlayers.getState().load(), get().load()])
    return null
  },

  transferMany: async (rows) => {
    const { data, error } = await supabase.rpc('transfer_many', { p_rows: rows })
    if (error) {
      const text = error.message.includes('fase16') || error.code === '42883' ? 'Rode o fase16.sql no Supabase.' : error.message
      return { error: text || 'Não foi possível transferir. Tente de novo.', count: 0 }
    }
    await Promise.all([usePlayers.getState().load(), get().load()])
    return { error: null, count: Number(data ?? rows.length) }
  },
}))
