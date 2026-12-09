import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import Delta from '@/components/Delta'
import PlayerPhoto from '@/components/PlayerPhoto'
import TeamLogo from '@/components/TeamLogo'
import { hoops } from '@/lib/money'
import { currentRound, playsIn, todayISO } from '@/lib/schedule'
import { SLOTS, SLOT_LABEL } from '@/lib/slots'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { useGames } from '@/store/games'
import { usePlayers } from '@/store/players'
import { usePrices } from '@/store/prices'
import { useRoster } from '@/store/roster'
import { isMarketOpen, useRounds } from '@/store/rounds'

const dec = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

function countdown(iso: string) {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return 'agora'
  const mins = Math.floor(ms / 60000)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}min`
  return `${m}min`
}

function Side({
  name,
  you,
  total,
  partial,
  wealth,
  right,
}: {
  name: string
  you: boolean
  total: number
  partial: number
  wealth: number
  right?: boolean
}) {
  return (
    <div className={right ? 'text-right' : ''}>
      <p className="font-semibold">
        {name}
        {you && <span className="ml-2 text-sm font-normal text-muted">você</span>}
      </p>
      <p className="font-display num mt-1 text-4xl sm:text-7xl">{dec(total)}</p>
      <p className="mt-1 text-sm text-muted">
        Parcial da rodada <span className="num font-semibold text-fg">+{dec(partial)}</span>
      </p>
      <p className="text-sm text-muted">Patrimônio de {hoops(wealth)}</p>
    </div>
  )
}

export default function Dashboard() {
  const { profile, session } = useAuth()
  const me = session?.user.id
  const { players, load: loadPlayers } = usePlayers()
  const { profiles, wallets, slots } = useRoster()
  const bids = useBids((s) => s.bids)
  const changes = usePrices((s) => s.changes)
  const games = useGames((s) => s.games)
  const { rounds, allScores, stats, loadAllScores, loadRound } = useRounds()

  const round = currentRound(rounds)
  const roundId = round?.id

  useEffect(() => {
    void loadPlayers()
    void loadAllScores()
  }, [loadPlayers, loadAllScores])

  useEffect(() => {
    if (roundId) void loadRound(roundId)
  }, [roundId, loadRound])

  const open = isMarketOpen(rounds)
  const today = todayISO()
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players])
  const ownerOf = useMemo(() => new Map(slots.map((s) => [s.player_id, s.user_id])), [slots])
  const statOf = useMemo(() => new Map(stats.map((s) => [s.player_id, s])), [stats])

  const wealth = (uid: string) => {
    const cash = wallets.find((w) => w.user_id === uid)?.cash ?? 0
    const reserved = bids
      .filter((b) => b.status === 'open' && b.bidder_id === uid)
      .reduce((sum, b) => sum + b.amount, 0)
    const worth = slots
      .filter((s) => s.user_id === uid)
      .reduce((sum, s) => sum + (byId.get(s.player_id)?.price ?? 0), 0)
    return cash + reserved + worth
  }

  const partial = (uid: string) =>
    slots.filter((s) => s.user_id === uid).reduce((sum, s) => sum + (statOf.get(s.player_id)?.fantasy ?? 0), 0)

  const sides = [...profiles]
    .sort((a, b) => Number(b.id === me) - Number(a.id === me))
    .map((p) => ({
      p,
      total: allScores.filter((s) => s.user_id === p.id).reduce((sum, s) => sum + s.fantasy, 0),
      partial: partial(p.id),
      wealth: wealth(p.id),
    }))

  const gap = sides.length === 2 ? sides[0].total + sides[0].partial - (sides[1].total + sides[1].partial) : 0
  const leader = gap === 0 ? null : gap > 0 ? sides[0] : sides[1]

  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.display_name ?? '—'
  const playerName = (id: string) => byId.get(id)?.name ?? 'um jogador'
  const incoming = bids.filter((b) => b.status === 'open' && b.owner_id === me)

  // Meu elenco: pontos na rodada e jogos de hoje
  const mine = SLOTS.map((slot) => {
    const sl = slots.find((s) => s.user_id === me && s.slot === slot)
    const player = sl ? byId.get(sl.player_id) : undefined
    return { slot, player }
  })
  const playingToday = mine.filter(
    (m) => m.player && games.some((g) => g.game_date === today && playsIn(g, m.player!.nba_team)),
  ).length
  const nextOf = (team: string) => games.find((g) => g.game_date >= today && playsIn(g, team))

  // Destaques da rodada (todos os jogadores com estatística lançada)
  const top = [...stats]
    .filter((s) => s.games > 0)
    .sort((a, b) => b.fantasy - a.fantasy)
    .slice(0, 5)

  // Valorização da última rodada fechada
  const lastRound = changes[0]?.round_id
  const lastChanges = changes.filter((c) => c.round_id === lastRound)
  const delta = (c: { new_price: number; old_price: number }) => c.new_price - c.old_price
  const rises = [...lastChanges].sort((a, b) => delta(b) - delta(a)).slice(0, 4)
  const falls = [...lastChanges].filter((c) => delta(c) < 0).sort((a, b) => delta(a) - delta(b)).slice(0, 4)

  // Placar por rodada fechada
  const closed = rounds.filter((r) => r.status === 'closed').sort((a, b) => b.number - a.number).slice(0, 5)

  const ownerTag = (pid: string) => {
    const o = ownerOf.get(pid)
    return !o ? 'Livre' : o === me ? 'Você' : nameOf(o)
  }

  return (
    <Shell>
      <main className="mx-auto max-w-5xl px-5 py-8">
        {!profile && (
          <p role="alert" className="mb-4">
            Sua conta ainda não tem perfil. Rode o arquivo supabase/schema.sql no SQL Editor e entre de novo.
          </p>
        )}

        {/* Estado da rodada */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {round ? (
            <>
              <span className="rounded-full bg-raised px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em]">
                Rodada {round.number}
              </span>
              <span className="text-sm text-muted">
                {open
                  ? `Mercado fecha em ${countdown(round.lock_at)}`
                  : 'Rodada em andamento. O mercado reabre quando ela fechar.'}
              </span>
            </>
          ) : (
            <span className="text-sm text-muted">Nenhuma rodada em aberto. O mercado está aberto.</span>
          )}
        </div>

        {/* Placar */}
        <section aria-label="Placar" className="card mt-4 px-4 py-6 sm:px-6 sm:py-7">
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
            {sides[0] ? (
              <Side
                name={sides[0].p.display_name}
                you={sides[0].p.id === me}
                total={sides[0].total}
                partial={sides[0].partial}
                wealth={sides[0].wealth}
              />
            ) : (
              <div />
            )}
            <span aria-hidden className="font-display pb-10 text-3xl text-muted">
              x
            </span>
            {sides[1] ? (
              <Side
                name={sides[1].p.display_name}
                you={sides[1].p.id === me}
                total={sides[1].total}
                partial={sides[1].partial}
                wealth={sides[1].wealth}
                right
              />
            ) : (
              <div />
            )}
          </div>
          {sides.length === 2 && (
            <p className="mt-5 border-t border-line pt-4 text-center text-sm">
              {leader ? (
                <>
                  <strong>{leader.p.id === me ? 'Você lidera' : `${leader.p.display_name} lidera`}</strong> por{' '}
                  <span className="num font-semibold">{dec(Math.abs(gap))}</span> pontos, contando a parcial da rodada.
                </>
              ) : (
                'Empate, contando a parcial da rodada.'
              )}
            </p>
          )}
          {closed.length > 0 && sides.length === 2 && (
            <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {closed.map((r) => {
                const [a, b] = sides.map((s) =>
                  allScores.filter((x) => x.round_id === r.id && x.user_id === s.p.id).reduce((sum, x) => sum + x.fantasy, 0),
                )
                return (
                  <li key={r.id} className="flex items-center justify-between rounded-lg bg-raised/60 px-3 py-2">
                    <Link to={`/rodadas/${r.id}`} className="text-xs font-semibold uppercase tracking-wider text-muted hover:underline">
                      Rodada {r.number}
                    </Link>
                    <span className="num">
                      <span className={a >= b ? 'font-bold' : 'text-muted'}>{dec(a)}</span>
                      <span className="mx-2 text-muted">x</span>
                      <span className={b >= a ? 'font-bold' : 'text-muted'}>{dec(b)}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {/* Meu elenco */}
          <section className="card p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl">Seu elenco</h2>
              <Link to="/elenco" className="link text-sm">
                Ver completo
              </Link>
            </div>
            <p className="mt-1 text-xs text-muted">
              {games.length === 0
                ? 'Pontos fantasy já lançados na rodada.'
                : playingToday === 0
                  ? 'Ninguém do seu elenco joga hoje.'
                  : `${playingToday} ${playingToday === 1 ? 'jogador seu joga' : 'jogadores seus jogam'} hoje.`}
            </p>
            <ul className="mt-3">
              {mine.map(({ slot, player }) => {
                if (!player) {
                  return (
                    <li key={slot} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-raised text-[10px] text-muted">
                        {slot === 'SIXTH' ? '6º' : slot}
                      </span>
                      <span className="flex-1 text-muted">Vaga livre ({SLOT_LABEL[slot]})</span>
                      <Link to="/jogadores" className="link text-xs">
                        Mercado
                      </Link>
                    </li>
                  )
                }
                const st = statOf.get(player.id)
                const next = nextOf(player.nba_team)
                const playsToday = next?.game_date === today
                const opp = next ? (next.home === player.nba_team ? next.away : next.home) : null
                return (
                  <li key={slot} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                    <PlayerPhoto key={player.id} name={player.name} nbaId={player.nba_id} size={36} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/jogadores/${player.id}`} className="font-medium hover:underline">
                        {player.name}
                      </Link>
                      <p className="flex items-center gap-1.5 text-xs text-muted">
                        {SLOT_LABEL[slot]} · {player.nba_team}
                        {next && opp && (
                          <>
                            <span>·</span>
                            <TeamLogo abbr={opp} size={14} />
                            <span className={playsToday ? 'font-semibold text-fg' : ''}>
                              {playsToday ? 'hoje' : short(next.game_date)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="num text-right">
                      <p className="font-bold">{dec(st?.fantasy ?? 0)}</p>
                      <p className="text-[11px] text-muted">
                        {st?.games ?? 0} {(st?.games ?? 0) === 1 ? 'jogo' : 'jogos'}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Destaques da rodada */}
          <section className="card p-5">
            <h2 className="font-display text-2xl">Destaques da rodada</h2>
            <p className="mt-1 text-xs text-muted">Quem mais pontuou até agora. Jogador livre dá para comprar.</p>
            <ul className="mt-3">
              {top.map((s, i) => {
                const p = byId.get(s.player_id)
                if (!p) return null
                const tag = ownerTag(p.id)
                return (
                  <li key={s.player_id} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                    <span className="num w-4 text-center text-xs text-muted">{i + 1}</span>
                    <PlayerPhoto key={p.id} name={p.name} nbaId={p.nba_id} size={36} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/jogadores/${p.id}`} className="font-medium hover:underline">
                        {p.name}
                      </Link>
                      <p className="text-xs text-muted">
                        {p.nba_team} · {hoops(p.price)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="num font-bold">{dec(Number(s.fantasy))}</p>
                      <p
                        className={`text-[11px] ${tag === 'Livre' ? 'font-semibold text-up' : tag === 'Você' ? 'text-accent' : 'text-muted'}`}
                      >
                        {tag}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
            {top.length === 0 && (
              <p className="mt-3 text-sm text-muted">Os destaques aparecem depois que as primeiras estatísticas forem lançadas.</p>
            )}
          </section>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <section>
            <h2 className="font-display text-2xl">Lances esperando</h2>
            <ul className="mt-3 border-t border-line">
              {incoming.map((b) => (
                <li key={b.id} className="border-b border-line">
                  <Link to="/lances" className="block py-3 text-sm hover:bg-raised">
                    {nameOf(b.bidder_id)} oferece <strong>{hoops(b.amount)}</strong> por {playerName(b.player_id)}
                  </Link>
                </li>
              ))}
            </ul>
            {incoming.length === 0 && <p className="mt-3 text-sm text-muted">Nenhum lance esperando.</p>}
          </section>

          <section>
            <h2 className="font-display text-2xl">Maiores altas</h2>
            <ul className="mt-3 border-t border-line">
              {rises.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 border-b border-line py-3 text-sm">
                  <Link to={`/jogadores/${c.player_id}`} className="hover:underline">
                    {playerName(c.player_id)}
                  </Link>
                  <span className="num text-xs">
                    <Delta value={delta(c)} />
                  </span>
                </li>
              ))}
            </ul>
            {rises.length === 0 && (
              <p className="mt-3 text-sm text-muted">Aparecem depois que a primeira rodada for fechada.</p>
            )}
          </section>

          <section>
            <h2 className="font-display text-2xl">Maiores quedas</h2>
            <ul className="mt-3 border-t border-line">
              {falls.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 border-b border-line py-3 text-sm">
                  <Link to={`/jogadores/${c.player_id}`} className="hover:underline">
                    {playerName(c.player_id)}
                  </Link>
                  <span className="num text-xs">
                    <Delta value={delta(c)} />
                  </span>
                </li>
              ))}
            </ul>
            {falls.length === 0 && (
              <p className="mt-3 text-sm text-muted">
                {lastChanges.length === 0 ? 'Aparecem depois que a primeira rodada for fechada.' : 'Nenhum jogador caiu.'}
              </p>
            )}
          </section>
        </div>
      </main>
    </Shell>
  )
}
