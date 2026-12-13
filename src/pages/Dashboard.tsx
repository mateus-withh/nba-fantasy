import { useEffect, useMemo } from 'react'
import { Crown, Dumbbell, Flame, Handshake, Shield, Target, TrendingDown, TrendingUp } from 'lucide-react'
import Highlights from '@/components/Highlights'
import type { Highlight } from '@/components/Highlights'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import Delta from '@/components/Delta'
import PlayerPhoto from '@/components/PlayerPhoto'
import TeamLogo from '@/components/TeamLogo'
import { hoops } from '@/lib/money'
import { addDays, currentRound, playsIn, todayISO } from '@/lib/schedule'
import { SLOTS, SLOT_LABEL } from '@/lib/slots'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { useGames, useMarket } from '@/store/games'
import { marketText } from '@/lib/market'
import { usePlayers } from '@/store/players'
import { usePrices } from '@/store/prices'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'

const dec = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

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
  const { rounds, allScores, stats, owners, loadAllScores, loadRound } = useRounds()

  const round = currentRound(rounds)
  const roundId = round?.id

  useEffect(() => {
    void loadPlayers()
    void loadAllScores()
  }, [loadPlayers, loadAllScores])

  useEffect(() => {
    if (roundId) void loadRound(roundId)
  }, [roundId, loadRound])

  const today = todayISO()
  const market = useMarket()
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players])
  const ownerOf = useMemo(() => new Map(slots.map((s) => [s.player_id, s.user_id])), [slots])

  const wealth = (uid: string) => {
    const cash = wallets.find((w) => w.user_id === uid)?.cash ?? 0
    const reserved = bids
      .filter((b) => b.status === 'open' && b.bidder_id === uid)
      .reduce((sum, b) => sum + b.amount + (b.fee ?? 0), 0)
    const worth = slots
      .filter((s) => s.user_id === uid)
      .reduce((sum, s) => sum + (byId.get(s.player_id)?.price ?? 0), 0)
    return cash + reserved + worth
  }

  // Só conta o jogo em que a pessoa era dona do jogador na hora em que ele começou
  const partial = (uid: string) => owners.filter((o) => o.user_id === uid).reduce((sum, o) => sum + o.fantasy, 0)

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

  // Destaques da rodada: uma carta por categoria (só entram as que têm alguém com valor)
  const played = stats.filter((s) => s.games > 0)
  const maxBy = <T,>(list: T[], get: (x: T) => number) =>
    list.reduce<T | null>((best, x) => (get(x) > 0 && (!best || get(x) > get(best)) ? x : best), null)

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

  const highlights: Highlight[] = []
  const add = (h: Omit<Highlight, 'owner'> | null) => h && highlights.push({ ...h, owner: ownerTag(h.player.id) })
  const stat = (label: string, key: string, icon: Highlight['icon'], unit: string, get: (s: (typeof played)[number]) => number, sub: (s: (typeof played)[number]) => string) => {
    const s = maxBy(played, get)
    const player = s && byId.get(s.player_id)
    add(s && player ? { key, label, icon, player, value: dec(get(s), Number.isInteger(get(s)) ? 0 : 2), unit, sub: sub(s) } : null)
  }
  const gm = (s: (typeof played)[number]) => `${s.games} ${s.games === 1 ? 'jogo' : 'jogos'}`
  stat('Líder da rodada', 'lider', Crown, 'fantasy', (s) => Number(s.fantasy), gm)
  const bestGame = maxBy(owners, (o) => o.fantasy)
  const bestGamePlayer = bestGame && byId.get(bestGame.player_id)
  add(
    bestGame && bestGamePlayer
      ? { key: 'jogo', label: 'Melhor jogo', icon: Flame, player: bestGamePlayer, value: dec(bestGame.fantasy), unit: 'fantasy', sub: `${bestGame.points} PTS · ${bestGame.rebounds} REB · ${bestGame.assists} AST · ${short(bestGame.game_date)}` }
      : null,
  )
  stat('Cestinha', 'pts', Target, 'pontos', (s) => s.points, gm)
  stat('Garçom', 'ast', Handshake, 'assist.', (s) => s.assists, gm)
  stat('Reboteiro', 'reb', Dumbbell, 'rebotes', (s) => s.rebounds, gm)
  stat('Muralha', 'def', Shield, 'roub+bloq', (s) => s.steals + s.blocks, (s) => `${s.steals} STL · ${s.blocks} BLK`)
  const rise = rises[0] && delta(rises[0]) > 0 ? rises[0] : null
  const fall = falls[0] ?? null
  const riseP = rise && byId.get(rise.player_id)
  const fallP = fall && byId.get(fall.player_id)
  add(rise && riseP ? { key: 'alta', label: 'Maior valorização', icon: TrendingUp, player: riseP, value: `+${dec(delta(rise), 0)}`, unit: 'Hoops', sub: `${hoops(rise.new_price)} agora` } : null)
  add(fall && fallP ? { key: 'queda', label: 'Maior queda', icon: TrendingDown, player: fallP, value: dec(delta(fall), 0), unit: 'Hoops', sub: `${hoops(fall.new_price)} agora` } : null)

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
                {marketText(market)} · semana de {short(round.starts_on)} a {short(addDays(round.starts_on, 6))}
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

        <Highlights items={highlights} />

        <div className="mt-8 grid gap-6 md:grid-cols-1">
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
                const own = owners.filter((o) => o.user_id === me && o.player_id === player.id)
                const st = { games: own.length, fantasy: own.reduce((sum, o) => sum + o.fantasy, 0) }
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
                      <p className="font-bold">{dec(st.fantasy)}</p>
                      <p className="text-[11px] text-muted">
                        {st.games} {st.games === 1 ? 'jogo' : 'jogos'}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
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
