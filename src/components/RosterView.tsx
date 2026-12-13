import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import RosterDeck, { canSwap } from '@/components/RosterDeck'
import Delta from '@/components/Delta'
import { SLOTS, SLOT_LABEL } from '@/lib/slots'
import { hoops } from '@/lib/money'
import { useRoster } from '@/store/roster'
import { usePlayers } from '@/store/players'
import { useBids } from '@/store/bids'
import RosterInsights from '@/components/RosterInsights'
import { buildInsight } from '@/lib/rosterInsights'
import type { PlayerInsight, StatRow } from '@/lib/rosterInsights'
import { currentRound } from '@/lib/schedule'
import { supabase } from '@/lib/supabase'
import { useGames } from '@/store/games'
import { useRounds } from '@/store/rounds'
import { useMarket } from '@/store/games'
import { lastDeltas, usePrices } from '@/store/prices'
import type { Player, SlotKey } from '@/types'

interface Props {
  userId: string
  editable?: boolean
  onError?: (message: string | null) => void
}

export default function RosterView({ userId, editable, onError }: Props) {
  const { slots, wallets, sell, move } = useRoster()
  const players = usePlayers((s) => s.players)
  const bids = useBids((s) => s.bids)
  const marketOpen = useMarket().open
  const deltas = lastDeltas(usePrices((s) => s.changes))
  const [active, setActive] = useState(0)
  const rounds = useRounds((s) => s.rounds)
  const games = useGames((s) => s.games)
  const [stats, setStats] = useState<StatRow[]>([])

  const byId = new Map(players.map((p) => [p.id, p]))
  const mine = new Map(slots.filter((s) => s.user_id === userId).map((s) => [s.slot, s.player_id]))
  const cash = wallets.find((w) => w.user_id === userId)?.cash ?? 0
  const worth = [...mine.values()].reduce((sum, id) => sum + (byId.get(id)?.price ?? 0), 0)
  const reserved = bids
    .filter((b) => b.status === 'open' && b.bidder_id === userId)
    .reduce((sum, b) => sum + b.amount, 0)

  const playerIds = [...mine.values()].sort().join(',')
  useEffect(() => {
    const ids = playerIds ? playerIds.split(',') : []
    if (ids.length === 0) return void setStats([])
    let alive = true
    void supabase
      .from('round_stats')
      .select('round_id,player_id,games,fantasy')
      .in('player_id', ids)
      .then(({ data }) => {
        if (alive) setStats(((data as StatRow[] | null) ?? []).map((s) => ({ ...s, fantasy: Number(s.fantasy) })))
      })
    return () => {
      alive = false
    }
  }, [playerIds, rounds])

  const round = currentRound(rounds)
  const roundId = round?.id
  const owners = useRounds((s) => s.owners)
  const loadOwners = useRounds((s) => s.loadOwners)
  useEffect(() => {
    if (roundId) void loadOwners(roundId)
  }, [roundId, loadOwners])

  const insights = new Map<SlotKey, PlayerInsight>()
  for (const [slotKey, pid] of mine) {
    const p = byId.get(pid)
    if (!p) continue
    // Só os jogos em que esse usuário era dono na hora em que começaram
    const own = owners.filter((o) => o.user_id === userId && o.player_id === pid)
    const counted = { games: own.length, points: own.reduce((sum, o) => sum + o.fantasy, 0) }
    insights.set(slotKey, buildInsight(p, stats, rounds, round, games, counted))
  }

  const byslot = new Map<SlotKey, Player | undefined>(SLOTS.map((k) => [k, byId.get(mine.get(k) ?? '')]))
  const avgs = new Map<SlotKey, number | null>(SLOTS.map((k) => [k, insights.get(k)?.avg ?? null]))

  const slot = SLOTS[active]
  const player = byId.get(mine.get(slot) ?? '')
  const go = (d: number) => setActive((active + d + SLOTS.length) % SLOTS.length)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowRight') setActive((a) => (a + 1) % SLOTS.length)
      if (e.key === 'ArrowLeft') setActive((a) => (a + SLOTS.length - 1) % SLOTS.length)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  async function doSell(s: SlotKey) {
    onError?.(await sell(s))
  }

  async function doMove(to: SlotKey, from: SlotKey = slot) {
    const err = await move(from, to)
    onError?.(err)
    if (!err) setActive(SLOTS.indexOf(to))
  }

  // Vagas para onde esse jogador pode ir (vazias ou trocando com outro que também joga na vaga atual)
  const targets = player ? SLOTS.filter((s) => canSwap(byslot, slot, s)) : []

  const figures: [string, number][] = [
    ['Caixa', cash],
    ['Reservado em lances', reserved],
    ['Elenco', worth],
    ['Patrimônio', cash + reserved + worth],
  ]

  return (
    <section>
      <dl className="card grid grid-cols-2 gap-x-6 gap-y-4 p-5 sm:grid-cols-4">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
            <dd className="num mt-1 font-semibold">{hoops(value)}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6">
        <RosterDeck
          byslot={byslot}
          avgs={avgs}
          active={active}
          onChange={setActive}
          draggable={!!editable && marketOpen}
          onMove={(from, to) => void doMove(to, from)}
        />
        {editable && (
          <p className="mt-3 text-center text-xs text-muted">
            {marketOpen
              ? 'Arraste uma carta para outra vaga para trocar de posição (só vagas compatíveis).'
              : 'Mercado fechado: não dá para trocar jogadores de vaga agora.'}
          </p>
        )}
      </div>

      <div className="mt-1 flex items-center justify-center gap-4">
        <button className="btn-ghost btn-sm" aria-label="Jogador anterior" onClick={() => go(-1)}>
          ‹
        </button>
        <div className="min-w-52 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            {SLOT_LABEL[slot]}, {active + 1} de {SLOTS.length}
          </p>
          {player ? (
            <p className="num mt-1 font-semibold">
              {hoops(player.price)}
              <span className="ml-3 text-xs">
                <Delta value={deltas.get(player.id)} />
              </span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">Nenhum jogador nessa vaga</p>
          )}
        </div>
        <button className="btn-ghost btn-sm" aria-label="Próximo jogador" onClick={() => go(1)}>
          ›
        </button>
      </div>

      {editable && (
        <div className="mt-4 text-center">
          {player ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button className="btn btn-sm" disabled={!marketOpen} onClick={() => void doSell(slot)}>
                Vender por {hoops(player.price)}
              </button>
              {targets.length > 0 && (
                <select
                  className="input w-auto text-sm"
                  aria-label="Mudar de vaga"
                  disabled={!marketOpen}
                  value=""
                  onChange={(e) => void doMove(e.target.value as SlotKey)}
                >
                  <option value="">Mudar de vaga…</option>
                  {targets.map((s) => {
                    const other = byId.get(mine.get(s) ?? '')
                    return (
                      <option key={s} value={s}>
                        {SLOT_LABEL[s]}
                        {other ? ` (troca com ${other.name})` : ''}
                      </option>
                    )
                  })}
                </select>
              )}
            </div>
          ) : (
            <Link to="/jogadores" className="btn btn-sm">
              Ir ao mercado
            </Link>
          )}
        </div>
      )}
      {player && (
        <p className="mt-4 text-center text-sm">
          <Link to={`/jogadores/${player.id}`} className="link">
            Ver estatísticas por rodada
          </Link>
        </p>
      )}

      <RosterInsights insights={insights} deltas={deltas} round={round} hasCalendar={games.length > 0} />
    </section>
  )
}
