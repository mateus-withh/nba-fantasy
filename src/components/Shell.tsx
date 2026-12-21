import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Handshake, Home, Menu, Search, ShieldCheck, Users, X } from 'lucide-react'
import { useAuth } from '@/store/auth'
import { supabase } from '@/lib/supabase'
import { hoops } from '@/lib/money'
import { useBids } from '@/store/bids'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import { currentRound } from '@/lib/schedule'
import { usePrices } from '@/store/prices'
import { useTeams } from '@/store/teams'
import { useInjuries } from '@/store/injuries'
import { useGames, useMarket } from '@/store/games'
import { marketText } from '@/lib/market'
import DayRecap from '@/components/DayRecap'

const link =
  'whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.14em] text-fg/90 underline-offset-[5px] hover:text-fg hover:underline aria-[current=page]:text-fg aria-[current=page]:underline'

const tab =
  'flex w-full flex-col items-center gap-1 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted aria-[current=page]:text-fg'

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
  const rounds = useRounds((s) => s.rounds)
  const [more, setMore] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => setMore(false), [pathname])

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
          useInjuries.getState().load(),
        ]),
      )
  }, [loadBids, loadRounds])

  const pending = bids.filter((b) => b.status === 'open' && b.owner_id === me).length
  const cash = wallets.find((w) => w.user_id === me)?.cash ?? 0
  const round = currentRound(rounds)
  const market = useMarket()
  const marketLine = round ? `${marketText(market)} · Rodada ${round.number}` : marketText(market)

  return (
    <div className="min-h-screen">
      <DayRecap />
      <header className="sticky top-0 z-20 bg-bg/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
          <LogoMark />

          <nav className="hidden items-center gap-5 md:flex" aria-label="Principal">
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
            <NavLink to="/perfil" className={link}>
              Perfil
            </NavLink>
            {profile?.role === 'admin' && (
              <NavLink to="/admin" className="admin-nav">
                <ShieldCheck size={13} aria-hidden /> Admin
              </NavLink>
            )}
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
            <button
              onClick={() => void signOut()}
              className="link hidden text-[11px] font-semibold uppercase tracking-[0.14em] md:block"
            >
              Sair
            </button>
          </div>
        </div>
        <p className="mx-auto max-w-6xl px-5 pb-2 text-xs text-muted">
          <span className={market.open ? 'text-up' : 'text-down'} aria-hidden>
            ●
          </span>{' '}
          {marketLine}
        </p>
      </header>
      <div className="pb-24 md:pb-0">{children}</div>

      {/* Menu do celular */}
      <nav
        aria-label="Menu do celular"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 backdrop-blur md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {[
            { to: '/', label: 'Início', Icon: Home, end: true },
            { to: '/elenco', label: 'Elenco', Icon: Users },
            { to: '/jogadores', label: 'Mercado', Icon: Search },
            { to: '/lances', label: 'Lances', Icon: Handshake, badge: pending },
          ].map(({ to, label, Icon, end, badge }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={tab}>
                <span className="relative">
                  <Icon size={20} aria-hidden />
                  {!!badge && badge > 0 && (
                    <span className="absolute -right-2 -top-1.5 rounded-full bg-fg px-1 text-[9px] font-bold leading-4 text-bg">
                      {badge}
                    </span>
                  )}
                </span>
                {label}
              </NavLink>
            </li>
          ))}
          <li>
            <button type="button" className={tab} aria-expanded={more} onClick={() => setMore((v) => !v)}>
              {more ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
              Mais
            </button>
          </li>
        </ul>
      </nav>

      {more && (
        <div className="fixed inset-x-0 bottom-[60px] z-30 border-t border-line bg-bg px-5 py-3 md:hidden">
          <ul className="mx-auto max-w-md text-sm">
            {[
              ['/rodadas', 'Rodadas'],
              ['/ranking', 'Ranking'],
              ['/historico', 'Histórico'],
              ['/perfil', 'Perfil'],
              ...(profile?.role === 'admin' ? [['/admin', 'Admin']] : []),
            ].map(([to, label]) => (
              <li key={to}>
                <NavLink to={to} className="block border-b border-line py-3 font-medium aria-[current=page]:text-accent">
                  {label}
                </NavLink>
              </li>
            ))}
            <li>
              <button onClick={() => void signOut()} className="block w-full py-3 text-left font-medium text-muted">
                Sair ({nome})
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}
