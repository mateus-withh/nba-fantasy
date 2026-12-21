import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Crown, Dumbbell, Flame, Handshake, Shield, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Shell from '@/components/Shell'
import { Photo } from '@/components/RosterDeck'
import { CARD_LABEL } from '@/lib/cards'
import type { CardKind, HighlightCard } from '@/lib/cards'
import { splitName } from '@/lib/names'
import { teamColor } from '@/lib/teamColors'
import { useAuth } from '@/store/auth'
import { useCards } from '@/store/cards'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import type { Player } from '@/types'

const ICON: Record<CardKind, LucideIcon> = { jogo: Flame, lider: Crown, pts: Target, ast: Handshake, reb: Dumbbell, def: Shield }
const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const dec = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

function CardView({ card, player }: { card: HighlightCard; player: Player }) {
  const [first, last] = splitName(player.name)
  const Icon = ICON[card.kind]
  const label = CARD_LABEL[card.kind]
  return (
    <Link
      to={`/jogadores/${player.id}`}
      className={`deck-card pf-card ${card.scope === 'round' ? 'is-gold' : ''}`}
      style={{ '--tc': teamColor(player.nba_team) } as React.CSSProperties}
    >
      <span className="deck-bg" />
      <span className="deck-photo">
        <Photo player={player} />
      </span>
      <span className="deck-slot hl-label">
        <Icon size={13} aria-hidden /> {card.scope === 'round' ? label.round : label.day}
      </span>
      <span className="deck-info hl-info">
        <span className="hl-value">
          {dec(card.value)}
          <small>{label.unit}</small>
        </span>
        <span className="deck-first">{first}</span>
        <span className="deck-last">{last}</span>
        <span className="hl-sub">{card.sub}</span>
        <span className="hl-owner">{card.scope === 'day' && card.date ? short(card.date) : 'Rodada'}</span>
      </span>
    </Link>
  )
}

export default function Profile() {
  const me = useAuth((s) => s.session?.user.id)
  const { profiles, load: loadRoster } = useRoster()
  const { players, load: loadPlayers } = usePlayers()
  const { rounds, load: loadRounds } = useRounds()
  const { cards, loaded, error, load } = useCards()
  const [viewing, setViewing] = useState<string | null>(null)
  const [scope, setScope] = useState<'all' | 'day' | 'round'>('all')

  useEffect(() => {
    void loadRoster()
    void loadPlayers()
    void loadRounds()
    void load()
  }, [loadRoster, loadPlayers, loadRounds, load])

  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players])
  const target = viewing ?? me ?? ''
  const mine = useMemo(() => cards.filter((c) => c.userId === target && byId.has(c.playerId)), [cards, target, byId])
  const shown = mine.filter((c) => scope === 'all' || c.scope === scope)

  const groups = useMemo(() => {
    const out = new Map<string, HighlightCard[]>()
    for (const c of shown) out.set(c.roundId, [...(out.get(c.roundId) ?? []), c])
    return [...out.entries()]
      .map(([roundId, list]) => ({
        round: rounds.find((r) => r.id === roundId),
        list: [...list].sort((a, b) => (a.scope === b.scope ? (b.date ?? '').localeCompare(a.date ?? '') : a.scope === 'round' ? -1 : 1)),
      }))
      .sort((a, b) => (b.round?.number ?? 0) - (a.round?.number ?? 0))
  }, [shown, rounds])

  if (!me) return null
  const tabs = [{ id: me, label: 'Meu perfil' }, ...profiles.filter((p) => p.id !== me).map((p) => ({ id: p.id, label: p.display_name }))]
  const name = profiles.find((p) => p.id === target)?.display_name ?? ''
  const nRound = mine.filter((c) => c.scope === 'round').length
  const nDay = mine.length - nRound

  return (
    <Shell>
      <main className="fit mx-auto max-w-6xl px-5 py-8">
        <h1 className="font-display text-4xl">Perfil</h1>
        <p className="mt-1 text-sm text-muted">
          Quando um jogador seu é destaque do dia ou da rodada, a carta vem para a sua coleção na hora em que o jogo é importado.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button key={t.id} className="chip" aria-pressed={target === t.id} onClick={() => setViewing(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        <section className="card mt-6 grid grid-cols-3 gap-4 p-5">
          {(
            [
              [name || 'Coleção', String(mine.length), 'cartas'],
              ['Da rodada', String(nRound), 'cartas'],
              ['Do dia', String(nDay), 'cartas'],
            ] as const
          ).map(([label, value, unit]) => (
            <div key={label}>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
              <p className="font-display num text-4xl">
                {value} <small className="text-sm font-normal text-muted">{unit}</small>
              </p>
            </div>
          ))}
        </section>

        <div className="mt-6 flex flex-wrap gap-2">
          {(
            [
              ['all', 'Todas'],
              ['round', 'Da rodada'],
              ['day', 'Do dia'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className="chip" aria-pressed={scope === id} onClick={() => setScope(id)}>
              {label}
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm font-medium">
            {error}
          </p>
        )}
        {loaded && !error && groups.length === 0 && (
          <p className="card mt-6 p-5 text-sm text-muted">
            Ainda sem cartas por aqui. Elas aparecem quando um jogador do elenco é o destaque de um dia ou de uma rodada.
          </p>
        )}

        <div className="fit-scroll">
        {groups.map(({ round, list }) => (
          <section key={round?.id ?? 'x'} className="mt-8">
            <h2 className="font-display text-2xl">{round ? `Rodada ${round.number}` : 'Rodada'}</h2>
            <div className="pf-grid mt-4">
              {list.map((c) => (
                <CardView key={c.id} card={c} player={byId.get(c.playerId)!} />
              ))}
            </div>
          </section>
        ))}
        </div>
      </main>
    </Shell>
  )
}
