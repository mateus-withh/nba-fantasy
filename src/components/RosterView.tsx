import InjuryBadge from '@/components/InjuryBadge'
import { useInjuries } from '@/store/injuries'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import RosterDeck from '@/components/RosterDeck'
import { useConfirm } from '@/components/ConfirmDialog'
import { sellConfirm } from '@/lib/confirmTexts'
import Delta from '@/components/Delta'
import { Photo } from '@/components/RosterDeck'
import TeamLogo from '@/components/TeamLogo'
import { splitName } from '@/lib/names'
import { teamColor } from '@/lib/teamColors'
import { SLOTS, SLOT_LABEL, positionsOf } from '@/lib/slots'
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
  const [ask, dialog] = useConfirm()
  const rounds = useRounds((s) => s.rounds)
  const games = useGames((s) => s.games)
  const [stats, setStats] = useState<StatRow[]>([])

  const byId = new Map(players.map((p) => [p.id, p]))
  const mine = new Map(slots.filter((s) => s.user_id === userId).map((s) => [s.slot, s.player_id]))
  const cash = wallets.find((w) => w.user_id === userId)?.cash ?? 0
  const worth = [...mine.values()].reduce((sum, id) => sum + (byId.get(id)?.price ?? 0), 0)
  const reserved = bids
    .filter((b) => b.status === 'open' && b.bidder_id === userId)
    .reduce((sum, b) => sum + b.amount + (b.fee ?? 0), 0)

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

  const injuries = useInjuries((s) => s.byPlayer)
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
    const p = byId.get(mine.get(s) ?? '')
    if (p && !(await ask(sellConfirm(p, s, cash)))) return
    onError?.(await sell(s))
  }

  async function doMove(to: SlotKey, from: SlotKey) {
    const err = await move(from, to)
    onError?.(err)
    if (!err) setActive(SLOTS.indexOf(to))
  }

  // Vagas para onde esse jogador pode ir (vazias ou trocando com outro que também joga na vaga atual)
  const figures: [string, number][] = [
    ['Caixa', cash],
    ['Reservado em lances', reserved],
    ['Elenco', worth],
    ['Patrimônio', cash + reserved + worth],
  ]

  const hurt = SLOTS.flatMap((k) => {
    const p = byslot.get(k)
    const inj = p ? injuries.get(p.id) : undefined
    return p && inj ? [{ slot: k, player: p, inj }] : []
  }).sort((a, b) => (a.inj.status === b.inj.status ? 0 : a.inj.status === 'out' ? -1 : 1))

  return (
    <section className="lg:flex lg:h-full lg:min-h-0 lg:flex-col">
      {hurt.length > 0 && (
        <div role="status" className={`inj-alert mb-4 ${hurt.some((h) => h.inj.status === 'out') ? 'is-out' : 'is-doubtful'}`}>
          <strong>
            {hurt.some((h) => h.inj.status === 'out')
              ? `${hurt.filter((h) => h.inj.status === 'out').length === 1 ? 'Jogador fora' : 'Jogadores fora'} no seu elenco`
              : 'Jogador em dúvida no seu elenco'}
          </strong>
          <ul>
            {hurt.map(({ slot: k, player: hp, inj }) => (
              <li key={hp.id}>
                <InjuryBadge injury={inj} /> <b>{hp.name}</b> ({k === 'SIXTH' ? '6º homem' : SLOT_LABEL[k]}){inj.detail ? `: ${inj.detail}` : ''}
                {inj.return_date ? ` · retorno: ${inj.return_date}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      <dl className="card grid grid-cols-2 gap-x-6 gap-y-4 p-5 sm:grid-cols-4 lg:shrink-0 lg:py-3">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
            <dd className="num mt-1 font-semibold">{hoops(value)}</dd>
          </div>
        ))}
      </dl>

      {/* Painel da vaga selecionada */}
      <div className="lg:mt-4 lg:grid lg:shrink-0 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-4">
      <section
        className="card relative mt-5 overflow-hidden p-5 sm:p-6 lg:mt-0 lg:py-4"
        style={{ '--tc': teamColor(player?.nba_team) } as React.CSSProperties}
        aria-live="polite"
      >
        <span aria-hidden className="absolute inset-0 opacity-50" style={{ background: 'linear-gradient(95deg, var(--tc), transparent 60%)' }} />
        {player && (
          <span aria-hidden className="hero-photo">
            <Photo key={player.id} player={player} />
          </span>
        )}
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              {SLOT_LABEL[slot]} · vaga {slot === 'SIXTH' ? '6º' : slot} · {active + 1} de {SLOTS.length}
            </p>
            <span className="flex gap-2">
              <button className="btn-ghost btn-sm" aria-label="Jogador anterior" onClick={() => go(-1)}>
                ‹
              </button>
              <button className="btn-ghost btn-sm" aria-label="Próximo jogador" onClick={() => go(1)}>
                ›
              </button>
            </span>
          </div>

          {player ? (
            (() => {
              const [first, last] = splitName(player.name)
              const ins = insights.get(slot)
              const next = ins?.next
              const opp = next ? (next.home === player.nba_team ? next.away : next.home) : null
              const tiles: [string, string][] = [
                ['Preço', player.price.toLocaleString('pt-BR')],
                ['Fantasy/jogo', ins?.avg == null ? '–' : ins.avg.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })],
                ['Na rodada', ins ? `+${ins.roundPoints.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}` : '–'],
              ]
              return (
                <>
                  <h2 className="font-display mt-2 text-4xl sm:text-5xl lg:text-4xl">
                    {first && <span className="block text-base font-medium text-muted sm:text-lg">{first}</span>}
                    {last}
                  </h2>
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                    <TeamLogo abbr={player.nba_team} size={26} />
                    <InjuryBadge injury={injuries.get(player.id)} />
                    <span className="flex overflow-hidden rounded-sm border border-fg/30 text-[11px] font-bold">
                      {positionsOf(player).map((ps) => (
                        <i key={ps} className={`px-2 py-0.5 not-italic ${ps === slot || slot === 'SIXTH' ? 'bg-fg text-bg' : 'bg-black/40'}`}>
                          {ps}
                        </i>
                      ))}
                    </span>
                    {ins && ins.schedule.length > 0 && (
                      <span>
                        {ins.schedule.length} {ins.schedule.length === 1 ? 'jogo' : 'jogos'} na rodada
                      </span>
                    )}
                    {next && opp && (
                      <span className="inline-flex items-center gap-1.5">
                        próximo: {next.home === player.nba_team ? 'vs' : '@'} {opp}
                        {next.tipoff ? ` · ${next.tipoff.slice(0, 5)}` : ''}
                      </span>
                    )}
                    <span className="text-xs">
                      <Delta value={deltas.get(player.id)} />
                    </span>
                  </p>
                  <dl className="mt-5 grid max-w-xl grid-cols-3 gap-3 lg:mt-3">
                    {tiles.map(([label, value]) => (
                      <div key={label} className="rounded-xl border border-line bg-fg/10 px-4 py-3">
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
                        <dd className="num text-xl font-extrabold sm:text-2xl">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-5 lg:mt-3 flex flex-wrap items-center gap-2">
                    <Link to={`/jogadores/${player.id}`} className="btn btn-sm">
                      Ver página
                    </Link>
                    {editable && (
                      <button className="btn-ghost btn-sm" disabled={!marketOpen} onClick={() => void doSell(slot)}>
                        Vender por {hoops(player.price)}
                      </button>
                    )}
                  </div>
                </>
              )
            })()
          ) : (
            <div className="mt-3">
              <p className="text-sm text-muted">Nenhum jogador nessa vaga.</p>
              {editable && (
                <Link to="/jogadores" className="btn btn-sm mt-3 inline-block">
                  Ir ao mercado
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="mt-6 lg:mt-0 rv-deck">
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

      </div>

      {dialog}
      <div className="rv-insights lg:mt-4 lg:min-h-0">
        <RosterInsights insights={insights} deltas={deltas} round={round} hasCalendar={games.length > 0} />
      </div>
    </section>
  )
}
