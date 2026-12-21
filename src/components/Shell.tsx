import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { BarChart3, CalendarDays, Handshake, History, Home, LogOut, Menu, Moon, Search, ShieldCheck, Sun, UserRound, Users, X } from 'lucide-react'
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
import { useTheme } from '@/store/theme'
import Notifications from '@/components/Notifications'
import { useNotices } from '@/store/notices'

const tab =
  'flex w-full flex-col items-center gap-1 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted aria-[current=page]:text-fg'

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={Math.round(size * 1.18)} viewBox="0 0 22 26" aria-hidden="true">
      <circle cx="11" cy="13" r="10.5" fill="#ff7a1a" />
      <path d="M11 2.5v21M0.5 13h21M4 7c5 4.5 5 11.500 0 16M18 7c-5 4.5-5 11.500 0 16" fill="none" stroke="#0f172a" strokeWidth="1.2" strokeLinecap="round" />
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
  const { theme, toggle: toggleTheme } = useTheme()
  const dark = theme === 'dark'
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
          useNotices.getState().load(),
        ]),
      )
  }, [loadBids, loadRounds])

  const pending = bids.filter((b) => b.status === 'open' && b.owner_id === me).length
  const cash = wallets.find((w) => w.user_id === me)?.cash ?? 0
  const round = currentRound(rounds)
  const market = useMarket()
  const marketLine = round ? `${marketText(market)} · Rodada ${round.number}` : marketText(market)

  const items = [
    { to: '/', label: 'Início', Icon: Home, end: true },
    { to: '/elenco', label: 'Elenco', Icon: Users },
    { to: '/jogadores', label: 'Jogadores', Icon: Search },
    { to: '/lances', label: 'Lances', Icon: Handshake, badge: pending },
    { to: '/rodadas', label: 'Rodadas', Icon: CalendarDays },
    { to: '/ranking', label: 'Ranking', Icon: BarChart3 },
    { to: '/historico', label: 'Histórico', Icon: History },
    { to: '/perfil', label: 'Perfil', Icon: UserRound },
  ]

  return (
    <div className="min-h-screen md:pl-60">
      <DayRecap />

      {/* Menu lateral (computador) */}
      <aside
        aria-label="Menu lateral"
        className="side fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-side px-4 py-5 backdrop-blur md:flex"
      >
        <div className="flex items-center gap-3 px-2">
          <LogoMark />
          <span className="font-display text-lg font-bold leading-none">
            Fantasy
            <br />
            NBA
          </span>
        </div>

        <nav className="mt-7 flex flex-1 flex-col gap-1" aria-label="Principal">
          {items.map(({ to, label, Icon, end, badge }) => (
            <NavLink key={to} to={to} end={end} className="side-link">
              <Icon size={18} aria-hidden />
              <span className="flex-1">{label}</span>
              {!!badge && badge > 0 && (
                <span className="rounded-full bg-fg px-1.5 text-[10px] font-bold text-bg">{badge}</span>
              )}
            </NavLink>
          ))}
          {profile?.role === 'admin' && (
            <NavLink to="/admin" className="admin-nav mt-3 self-start">
              <ShieldCheck size={13} aria-hidden /> Admin
            </NavLink>
          )}
        </nav>

        <div className="side-cash">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Seu caixa</span>
          <b className="num mt-1 block text-2xl font-extrabold">{hoops(cash)}</b>
        </div>
      </aside>

      <header className="sticky top-0 z-20 bg-bg/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <span className="md:hidden">
            <LogoMark />
          </span>
          <p className="hidden min-w-0 flex-1 text-xs text-muted md:block">
            <span className={market.open ? 'text-up' : 'text-down'} aria-hidden>
              ●
            </span>{' '}
            {marketLine}
          </p>

          <div className="ml-auto flex items-center gap-5 text-sm">
            <span className="text-right leading-tight md:hidden">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Caixa</span>
              <span className="num font-semibold">{hoops(cash)}</span>
            </span>
            <span className="hidden items-center gap-2 sm:flex">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-raised text-xs font-bold uppercase">
                {nome.slice(0, 2)}
              </span>
              {nome}
              {profile?.role === 'admin' && (
                <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">admin</span>
              )}
            </span>
            <Notifications />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? 'Mudar para o modo claro' : 'Mudar para o modo noturno'}
              className="btn-ghost btn-sm !normal-case !tracking-normal"
            >
              {dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}
              <span className="hidden sm:inline">{dark ? 'Modo claro' : 'Modo noturno'}</span>
            </button>
            <button
              onClick={() => void signOut()}
              className="link hidden items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] md:inline-flex"
            >
              <LogOut size={14} aria-hidden /> Sair
            </button>
          </div>
        </div>
        <p className="mx-auto max-w-6xl px-5 pb-2 text-xs text-muted md:hidden">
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
              <button type="button" onClick={toggleTheme} className="flex w-full items-center gap-2 border-b border-line py-3 text-left font-medium">
                {dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
                {dark ? 'Modo claro' : 'Modo noturno'}
              </button>
            </li>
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
