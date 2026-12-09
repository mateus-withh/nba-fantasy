import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '@/store/auth'
import { supabase } from '@/lib/supabase'
import { hoops } from '@/lib/money'
import { useBids } from '@/store/bids'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import { usePrices } from '@/store/prices'
import { useTeams } from '@/store/teams'
import { useGames } from '@/store/games'

const link =
  'whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.14em] text-fg/90 underline-offset-[5px] hover:text-fg hover:underline aria-[current=page]:text-fg aria-[current=page]:underline'

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={Math.round(size * 1.18)} viewBox="0 0 22 26" aria-hidden="true">
      <path d="M2 2h18v12c0 5-4 8.5-9 10-5-1.5-9-5-9-10z" fill="none" stroke="#fff" strokeWidth="1.6" />
      <circle cx="11" cy="11" r="3.2" fill="#fff" />
    </svg>
  )
}

export default function Shell({ children }: { children: ReactNode }) {
  const { profile, session, signOut } = useAuth()
  const me = session?.user.id
  const nome = profile?.display_name ?? session?.user.email ?? ''
  const { bids, load: loadBids } = useBids()
  const wallets = useRoster((s) => s.wallets)
  const loadRounds = useRounds((s) => s.load)

  useEffect(() => {
    void supabase
      .rpc('sync_market')
      .then(() =>
        Promise.all([
          loadBids(),
          loadRounds(),
          useRoster.getState().load(),
          usePrices.getState().load(),
          useTeams.getState().load(),
          useGames.getState().load(),
        ]),
      )
  }, [loadBids, loadRounds])

  const pending = bids.filter((b) => b.status === 'open' && b.owner_id === me).length
  const cash = wallets.find((w) => w.user_id === me)?.cash ?? 0

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 bg-bg/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-4">
          <LogoMark />

          <nav className="order-last flex w-full gap-6 overflow-x-auto pb-1 md:order-none md:w-auto md:pb-0" aria-label="Principal">
            <NavLink to="/" end className={link}>
              Início
            </NavLink>
            <NavLink to="/elenco" className={link}>
              Elenco
            </NavLink>
            <NavLink to="/jogadores" className={link}>
              Jogadores
            </NavLink>
            <NavLink to="/lances" className={link}>
              Lances
              {pending > 0 && <span className="ml-1.5 rounded-full bg-fg px-1.5 text-[10px] font-bold text-bg">{pending}</span>}
            </NavLink>
            <NavLink to="/rodadas" className={link}>
              Rodadas
            </NavLink>
            <NavLink to="/ranking" className={link}>
              Ranking
            </NavLink>
            <NavLink to="/historico" className={link}>
              Histórico
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-5 text-sm">
            <span className="text-right leading-tight">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Caixa</span>
              <span className="num font-semibold">{hoops(cash)}</span>
            </span>
            <span className="hidden items-center gap-2 sm:flex">
              {nome}
              {profile?.role === 'admin' && (
                <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">admin</span>
              )}
            </span>
            <button onClick={() => void signOut()} className="link text-[11px] font-semibold uppercase tracking-[0.14em]">
              Sair
            </button>
          </div>
        </div>
      </header>
      {children}
    </div>
  )
}
