import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Player } from '@/types'
import type { PlayerInput } from '@/lib/importPlayers'

interface PlayersState {
  players: Player[]
  loading: boolean
  error: string | null
  load: () => Promise<void>
  save: (input: PlayerInput, id?: string) => Promise<string | null>
  setActive: (id: string, active: boolean) => Promise<string | null>
  importMany: (rows: PlayerInput[]) => Promise<string | null>
  setPhotoIds: (pairs: { player_id: string; nba_id: number }[]) => Promise<string | null>
}

const FAIL = 'Não foi possível salvar. Tente de novo.'

export const usePlayers = create<PlayersState>((set, get) => ({
  players: [],
  loading: false,
  error: null,

  load: async () => {
    set({ loading: true, error: null })
    const { data, error } = await supabase.from('players').select('*').order('name')
    set({
      players: (data as Player[] | null) ?? [],
      loading: false,
      error: error ? 'Não foi possível carregar os jogadores.' : null,
    })
  },

  save: async (input, id) => {
    const { error } = id
      ? await supabase.from('players').update(input).eq('id', id)
      : await supabase.from('players').insert(input)
    if (error) return error.code === '23505' ? 'Esse jogador já está cadastrado nesse time.' : FAIL
    await get().load()
    return null
  },

  setActive: async (id, active) => {
    const { error } = await supabase.from('players').update({ active }).eq('id', id)
    if (error) return FAIL
    await get().load()
    return null
  },

  importMany: async (rows) => {
    // Linhas com e sem nba_id vão em lotes separados, para não apagar IDs já cadastrados
    for (const group of [rows.filter((r) => r.nba_id), rows.filter((r) => !r.nba_id)]) {
      if (!group.length) continue
      const { error } = await supabase.from('players').upsert(group, { onConflict: 'name,nba_team' })
      if (error) return FAIL
    }
    await get().load()
    return null
  },

  setPhotoIds: async (pairs) => {
    const results = await Promise.all(
      pairs.map((p) => supabase.from('players').update({ nba_id: p.nba_id }).eq('id', p.player_id)),
    )
    if (results.some((r) => r.error)) return FAIL
    await get().load()
    return null
  },
}))
