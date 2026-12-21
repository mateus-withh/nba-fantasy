import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

export type NoticeKind = 'aviso' | 'atualizacao' | 'noticia'

export interface Notice {
  id: string
  kind: NoticeKind
  title: string
  body: string | null
  url?: string | null
  source?: string | null
  created_at: string
}

const SEEN = 'notices-seen'
const GONE = 'notices-dismissed'
const BUILD = 'notices-build'
const BUILD_NOTE = 'notices-build-note'

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* sem armazenamento: segue sem lembrar */
  }
}

function loadSet(key: string): Set<string> {
  try {
    return new Set(JSON.parse(read(key) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

// Detecta versão nova do app: na primeira visita só guarda, depois avisa quando muda
function detectUpdate(): string | null {
  const prev = read(BUILD)
  write(BUILD, __BUILD_ID__)
  if (prev && prev !== __BUILD_ID__) write(BUILD_NOTE, __BUILD_ID__)
  return read(BUILD_NOTE) === __BUILD_ID__ ? __BUILD_ID__ : null
}

interface NoticesState {
  notices: Notice[]
  seen: Set<string>
  dismissed: Set<string>
  updatedBuild: string | null
  load: () => Promise<void>
  add: (n: { kind: NoticeKind; title: string; body: string }) => Promise<string | null>
  remove: (id: string) => Promise<string | null>
  markSeen: (ids: string[]) => void
  dismiss: (ids: string[]) => void
}

export const useNotices = create<NoticesState>((set, get) => ({
  notices: [],
  seen: loadSet(SEEN),
  dismissed: loadSet(GONE),
  updatedBuild: detectUpdate(),

  load: async () => {
    const full = await supabase
      .from('notices')
      .select('id, kind, title, body, url, source, created_at')
      .order('created_at', { ascending: false })
      .limit(60)
    // Sem a fase 24 ainda, as colunas de link não existem: cai para as básicas
    const res = full.error
      ? await supabase.from('notices').select('id, kind, title, body, created_at').order('created_at', { ascending: false }).limit(60)
      : full
    set({ notices: (res.data as Notice[] | null) ?? [] })
  },

  add: async ({ kind, title, body }) => {
    const { error } = await supabase.from('notices').insert({ kind, title: title.trim(), body: body.trim() || null })
    if (error) return error.message
    await get().load()
    return null
  },

  remove: async (id) => {
    const { error } = await supabase.from('notices').delete().eq('id', id)
    if (error) return error.message
    await get().load()
    return null
  },

  markSeen: (ids) => {
    const seen = new Set(get().seen)
    ids.forEach((i) => seen.add(i))
    write(SEEN, JSON.stringify([...seen].slice(-200)))
    set({ seen })
  },

  // Apagar do sininho só some para você, neste aparelho
  dismiss: (ids) => {
    const dismissed = new Set(get().dismissed)
    ids.forEach((i) => dismissed.add(i))
    write(GONE, JSON.stringify([...dismissed].slice(-400)))
    set({ dismissed })
  },
}))
