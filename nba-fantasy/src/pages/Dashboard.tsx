import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Gavel, Store, Users } from 'lucide-react'
import Shell from '@/components/Shell'
import { fmtDateTime } from '@/pages/Rounds'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { isMarketOpen, useRounds } from '@/store/rounds'

const money = (n: number) => n.toLocaleString('pt-BR')

const SHORTCUTS = [
  { to: '/elenco', icon: Users, title: 'Elenco', text: 'Seus 6 jogadores, caixa e patrimônio.' },
  { to: '/jogadores', icon: Store, title: 'Jogadores', text: 'Compre jogadores livres e dê lances.' },
  { to: '/lances', icon: Gavel, title: 'Lances', text: 'Responda e acompanhe as ofertas.' },
  { to: '/rodadas', icon: CalendarDays, title: 'Rodadas', text: 'Calendário, pontuação e valorização.' },
]

function Tile({ label, value, sub, dot }: { label: string; value: string; sub: string; dot?: boolean }) {
  return (
    <div className="card p-5">
      <p className="flex items-center gap-2 text-sm text-muted">
        {dot !== undefined && <span aria-hidden className={`h-2 w-2 rounded-full ${dot ? 'bg-up' : 'bg-down'}`} />}
        {label}
      </p>
      <p className="num mt-2 text-2xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-muted">{sub}</p>
    </div>
  )
}

export default function Dashboard() {
  const { profile, session } = useAuth()
  const me = session?.user.id
  const players = usePlayers((s) => s.players)
  const loadPlayers = usePlayers((s) => s.load)
  const { wallets, slots } = useRoster()
  const bids = useBids((s) => s.bids)
  const rounds = useRounds((s) => s.rounds)

  useEffect(() => {
    void loadPlayers()
  }, [loadPlayers])

  const nome = profile?.display_name ?? session?.user.email ?? ''
  const cash = wallets.find((w) => w.user_id === me)?.cash ?? 0
  const reserved = bids
    .filter((b) => b.status === 'open' && b.bidder_id === me)
    .reduce((sum, b) => sum + b.amount, 0)
  const worth = slots
    .filter((s) => s.user_id === me)
    .reduce((sum, s) => sum + (players.find((p) => p.id === s.player_id)?.price ?? 0), 0)
  const marketOpen = isMarketOpen(rounds)
  const current = [...rounds].reverse().find((r) => r.status !== 'closed')
  const pending = bids.filter((b) => b.status === 'open' && b.owner_id === me).length

  return (
    <Shell>
      <main className="mx-auto max-w-5xl px-5 py-10">
        <p className="text-sm text-muted">Bem-vindo de volta</p>
        <h1 className="font-display text-5xl">Olá, {nome}</h1>

        {!profile && (
          <p role="alert" className="mt-3 max-w-prose">
            Sua conta ainda não tem perfil. Rode o arquivo supabase/schema.sql no SQL Editor e entre de novo.
          </p>
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Tile
            label="Mercado"
            dot={marketOpen}
            value={marketOpen ? 'Aberto' : 'Fechado'}
            sub={
              !current
                ? 'Sem rodada ativa'
                : marketOpen
                  ? `Fecha em ${fmtDateTime(current.lock_at)}`
                  : `Rodada ${current.number} em andamento`
            }
          />
          <Tile
            label="Caixa"
            value={money(cash)}
            sub={reserved > 0 ? `+ ${money(reserved)} reservado em lances` : 'Disponível para compras'}
          />
          <Tile label="Patrimônio" value={money(cash + reserved + worth)} sub={`Elenco avaliado em ${money(worth)}`} />
        </div>

        {pending > 0 && (
          <Link
            to="/lances"
            className="card mt-4 flex items-center justify-between gap-3 border-accent/50 px-5 py-4 transition-colors hover:bg-raised"
          >
            <span>
              Você tem <strong>{pending}</strong> {pending === 1 ? 'lance esperando' : 'lances esperando'} resposta.
            </span>
            <ArrowRight size={18} className="text-accent" aria-hidden />
          </Link>
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {SHORTCUTS.map(({ to, icon: Icon, title, text }) => (
            <Link key={to} to={to} className="card group p-5 transition-colors hover:border-accent/60 hover:bg-raised">
              <Icon size={22} className="text-accent" aria-hidden />
              <p className="mt-3 flex items-center gap-2 font-semibold">
                {title}
                <ArrowRight size={16} className="text-muted transition-transform group-hover:translate-x-1" aria-hidden />
              </p>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </Link>
          ))}
        </div>
      </main>
    </Shell>
  )
}
