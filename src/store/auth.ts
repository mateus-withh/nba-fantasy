import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types'

interface AuthState {
  session: Session | null
  profile: Profile | null
  loading: boolean
  init: () => Promise<void>
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  return (data as Profile | null) ?? null
}

let started = false

export const useAuth = create<AuthState>((set) => ({
  session: null,
  profile: null,
  loading: true,

  init: async () => {
    if (started) return
    started = true
    const { data } = await supabase.auth.getSession()
    const session = data.session
    set({ session, profile: session ? await fetchProfile(session.user.id) : null, loading: false })

    supabase.auth.onAuthStateChange((_event, next) => {
      set({ session: next })
      if (next) void fetchProfile(next.user.id).then((profile) => set({ profile }))
      else set({ profile: null })
    })
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error ? 'E-mail ou senha incorretos. Confira e tente de novo.' : null
  },

  signOut: async () => {
    await supabase.auth.signOut()
  },
}))
