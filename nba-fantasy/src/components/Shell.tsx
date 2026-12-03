import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '@/store/auth'
import { supabase } from '@/lib/supabase'
import { useBids } from '@/store/bids'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import { usePrices } from '@/store/prices'

const nav =
  'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:text-fg aria-[current=page]:bg-raised aria-[current=page]:text-fg'

export default function Shell({ children }: { children: ReactNode }) {
  const { profile, session, signOut } = useAuth()
  const nome = profile?.display_name ?? session?.user.email ?? ''
  const { bids, load: loadBids } = useBids()
  const loadRounds = useRounds((s) => s.load)

  useEffect(() => {
    void supabase
      .rpc('sync_market')
      .then(() =>
        Promise.all([loadBids(), loadRounds(), useRoster.getState().load(), usePrices.getState().load()]),
      )
  }, [loadBids, loadRounds])

  const pending = bids.filter((b) => b.status === 'open' && b.owner_id === session?.user.id).length

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-accent" aria-hidden>
              <circle cx="12" cy="12" r="10" />
              <path d="M2 12h20M12 2v20M5 5c4 3 4 11 0 14M19 5c-4 3-4 11 0 14" />
            </svg>
            <span className="font-display text-xl">Fantasy NBA</span>
          </div>

          <nav className="order-last flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
            <NavLink to="/" end className={nav}>
              Início
            </NavLink>
            <NavLink to="/elenco" className={nav}>
              Elenco
            </NavLink>
            <NavLink to="/jogadores" className={nav}>
              Jogadores
            </NavLink>
            <NavLink to="/lances" className={nav}>
              Lances
              {pending > 0 && (
                <span className="ml-1.5 rounded-full bg-accent px-1.5 text-xs font-bold text-accent-ink">{pending}</span>
              )}
            </NavLink>
            <NavLink to="/rodadas" className={nav}>
              Rodadas
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-raised font-bold" aria-hidden>
              {nome.charAt(0).toUpperCase()}
            </span>
            <span className="hidden sm:inline">{nome}</span>
            {profile?.role === 'admin' && (
              <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-xs font-semibold text-accent">admin</span>
            )}
            <button onClick={() => void signOut()} aria-label="Sair" className="btn-ghost btn-sm">
              <LogOut size={15} aria-hidden />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>
      {children}
    </div>
  )
}
