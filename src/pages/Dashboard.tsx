import { useEffect, useMemo, useState } from 'react'
import { Crown, Dumbbell, Flame, Handshake, Shield, Target, TrendingDown, TrendingUp } from 'lucide-react'
import Highlights from '@/components/Highlights'
import type { Highlight } from '@/components/Highlights'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import Delta from '@/components/Delta'
import TeamLogo from '@/components/TeamLogo'
import { hoops } from '@/lib/money'
import { catchupOf, incomeOf } from '@/lib/economy'
import { teamColor } from '@/lib/teamColors'
import { Photo } from '@/components/RosterDeck'
import { splitName } from '@/lib/names'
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
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{you ? 'Você' : 'Rival'}</p>
      <p className="text-lg font-bold sm:text-2xl">{name}</p>
      <p className="font-display num mt-1 text-[1.7rem] min-[420px]:text-4xl md:text-4xl">{dec(total)}</p>
      <p className="mt-1 text-xs text-muted sm:text-sm">
        Parcial <span className="num font-semibold text-fg">+{dec(partial)}</span> · Patrimônio{' '}
        <span className="num font-semibold text-fg">{wealth.toLocaleString('pt-BR')}</span>
      </p>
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
  const eco = useGames((s) => s.eco)
  const [tab, setTab] = useState<'altas' | 'quedas'>('altas')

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

  const myPartial = partial(me ?? '')
  const rivalPartial = Math.max(0, ...profiles.filter((p) => p.id !== me).map((p) => partial(p.id)))
  const myBonus = catchupOf(rivalPartial - myPartial, eco)
  const sum0 = sides.length === 2 ? Math.max(sides[0].total + sides[0].partial + sides[1].total + sides[1].partial, 1) : 1
  const share = sides.length === 2 ? ((sides[0].total + sides[0].partial) / sum0) * 100 : 50
  const dayNo = round
    ? Math.min(7, Math.max(1, Math.round((new Date(`${today}T12:00:00`).getTime() - new Date(`${round.starts_on}T12:00:00`).getTime()) / 86400000) + 1))
    : 0
  const todays = mine
    .filter((m) => m.player)
    .map((m) => {
      const g = games.find((x) => x.game_date === today && playsIn(x, m.player!.nba_team))
      return g ? { player: m.player!, g } : null
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
  const market_list = tab === 'altas' ? rises : falls

  return (
    <Shell>
      <main className="fit mx-auto max-w-7xl px-5 py-8">
        {!profile && (
          <p role="alert" className="mb-4">
            Sua conta ainda não tem perfil. Rode o arquivo supabase/schema.sql no SQL Editor e entre de novo.
          </p>
        )}

        {/* Faixa da rodada */}
        <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2">
          {round ? (
            <>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                Rodada {round.number} · {short(round.starts_on)} a {short(addDays(round.starts_on, 6))}
              </span>
              <span className="flex gap-1.5" aria-hidden>
                {Array.from({ length: 7 }, (_, i) => (
                  <i
                    key={i}
                    className={`block h-1.5 w-8 rounded-full ${i + 1 === dayNo ? 'bg-fg' : i + 1 < dayNo ? 'bg-accent' : 'bg-fg/20'}`}
                  />
                ))}
              </span>
              <span className="text-sm text-muted">
                Dia {dayNo} de 7 · {marketText(market)}
              </span>
            </>
          ) : (
            <span className="text-sm text-muted">Nenhuma rodada em aberto. O mercado está aberto.</span>
          )}
        </div>

        {/* Placar */}
        <section aria-label="Placar" className="card mt-3 shrink-0 px-4 py-6 sm:px-7 sm:py-7 md:py-4">
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
            {sides[0] ? (
              <Side name={sides[0].p.display_name} you={sides[0].p.id === me} total={sides[0].total} partial={sides[0].partial} wealth={sides[0].wealth} />
            ) : (
              <div />
            )}
            <span aria-hidden className="font-display pb-10 text-3xl text-muted md:pb-4">
              x
            </span>
            {sides[1] ? (
              <Side name={sides[1].p.display_name} you={sides[1].p.id === me} total={sides[1].total} partial={sides[1].partial} wealth={sides[1].wealth} right />
            ) : (
              <div />
            )}
          </div>
          {sides.length === 2 && (
            <>
              <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-fg/10 md:mt-3" aria-hidden>
                <i className="block h-full bg-fg" style={{ width: `${share}%` }} />
                <i className="block h-full bg-accent/50" style={{ width: `${100 - share}%` }} />
              </div>
              <p className="mt-3 text-center text-sm md:mt-2">
                {leader ? (
                  <>
                    <strong>{leader.p.id === me ? 'Você lidera' : `${leader.p.display_name} lidera`}</strong> por{' '}
                    <span className="num font-semibold">{dec(Math.abs(gap))}</span> pontos, contando a parcial da rodada.
                  </>
                ) : (
                  'Empate, contando a parcial da rodada.'
                )}
              </p>
            </>
          )}
          {(closed.length > 0 || round) && sides.length === 2 && (
            <ul className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4 text-sm md:mt-2 md:border-0 md:pt-0">
              {round && (
                <li className="flex items-center gap-3 rounded-lg bg-raised/60 px-3 py-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Rendimento estimado</span>
                  <span className="num">
                    <strong>+{(incomeOf(myPartial, eco) + myBonus).toLocaleString('pt-BR')}</strong> Hoops
                    {myBonus > 0 && <span className="ml-1 text-xs text-muted">(com {myBonus.toLocaleString('pt-BR')} de reequilíbrio)</span>}
                  </span>
                </li>
              )}
              {closed.map((r) => {
                const [a, b] = sides.map((sd) =>
                  allScores.filter((x) => x.round_id === r.id && x.user_id === sd.p.id).reduce((sum, x) => sum + x.fantasy, 0),
                )
                return (
                  <li key={r.id}>
                    <Link to={`/rodadas/${r.id}`} className="flex items-center gap-3 rounded-lg bg-raised/60 px-3 py-2 hover:bg-raised">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Rodada {r.number}</span>
                      <span className="num">
                        <span className={a >= b ? 'font-bold' : 'text-muted'}>{dec(a)}</span>
                        <span className="mx-1.5 text-muted">x</span>
                        <span className={b >= a ? 'font-bold' : 'text-muted'}>{dec(b)}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="mt-4 grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)]">
          <div className="relative min-w-0 lg:overflow-y-auto lg:pr-1">
            <Highlights items={highlights} />

            {/* Meu elenco */}
            <section className="mt-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-2xl">Seu elenco</h2>
                <Link to="/elenco" className="link text-xs font-semibold uppercase tracking-[0.14em]">
                  Abrir elenco
                </Link>
              </div>
              <div className="deck-grid deck-sm mt-3" role="list">
                {mine.map(({ slot, player }) => {
                  if (!player) {
                    return (
                      <Link key={slot} to="/jogadores" role="listitem" className="deck-card is-empty" aria-label={`${SLOT_LABEL[slot]}: vaga livre`}>
                        <span className="deck-empty">
                          <b>{slot === 'SIXTH' ? '6º' : slot}</b>
                          Vaga livre
                        </span>
                      </Link>
                    )
                  }
                  const own = owners.filter((o) => o.user_id === me && o.player_id === player.id)
                  const pts = own.reduce((sum, o) => sum + o.fantasy, 0)
                  const [first, last] = splitName(player.name)
                  return (
                    <Link
                      key={slot}
                      to={`/jogadores/${player.id}`}
                      role="listitem"
                      className="deck-card"
                      style={{ '--tc': teamColor(player.nba_team), filter: 'none' } as React.CSSProperties}
                    >
                      <span className="deck-bg" />
                      <span className="deck-photo">
                        <Photo player={player} />
                      </span>
                      <span className="deck-slot">{slot === 'SIXTH' ? '6º' : slot}</span>
                      <span className="deck-avg">
                        <b>{dec(pts, 1)}</b>
                        <i>NA RODADA</i>
                      </span>
                      <span className="deck-info">
                        <span className="deck-first">{first}</span>
                        <span className="deck-last">{last}</span>
                      </span>
                    </Link>
                  )
                })}
              </div>
            </section>
          </div>

          <aside className="relative space-y-3 lg:overflow-y-auto lg:pr-1 lg:[&_.card]:p-4 lg:[&_li]:py-1.5">
            <section className="card p-5">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Hoje no seu elenco</h2>
              {todays.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  {games.length === 0 ? 'O calendário ainda não foi cadastrado.' : 'Ninguém do seu elenco joga hoje.'}
                </p>
              ) : (
                <ul className="mt-2">
                  {todays.map(({ player, g }) => {
                    const home = g.home === player.nba_team
                    const opp = home ? g.away : g.home
                    return (
                      <li key={player.id} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                        <TeamLogo abbr={opp} size={26} />
                        <div className="min-w-0 flex-1">
                          <Link to={`/jogadores/${player.id}`} className="font-medium leading-tight hover:underline">
                            {player.name}
                          </Link>
                          <p className="text-xs text-muted">
                            {home ? 'vs' : '@'} {opp}
                            {g.tipoff ? ` · ${g.tipoff.slice(0, 5)}` : ''}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <section className="card p-5">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Lances esperando</h2>
              {incoming.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Nenhum lance esperando.</p>
              ) : (
                <ul className="mt-2">
                  {incoming.map((b) => (
                    <li key={b.id} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                      <span className="min-w-0 flex-1">
                        <strong className="block font-medium leading-tight">{playerName(b.player_id)}</strong>
                        <span className="text-xs text-muted">
                          {nameOf(b.bidder_id)} oferece {hoops(b.amount)}
                        </span>
                      </span>
                      <Link to="/lances" className="btn btn-sm">
                        Ver
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-5">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Mercado</h2>
              <div className="mt-3 flex gap-2" role="group" aria-label="Altas ou quedas">
                <button className="chip" aria-pressed={tab === 'altas'} onClick={() => setTab('altas')}>
                  Altas
                </button>
                <button className="chip" aria-pressed={tab === 'quedas'} onClick={() => setTab('quedas')}>
                  Quedas
                </button>
              </div>
              {market_list.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  {lastChanges.length === 0
                    ? 'Aparecem depois que a primeira rodada for fechada.'
                    : tab === 'quedas'
                      ? 'Nenhum jogador caiu.'
                      : 'Nenhuma alta.'}
                </p>
              ) : (
                <ul className="mt-2">
                  {market_list.map((c, i) => (
                    <li key={c.id} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                      <span className="w-4 font-bold text-muted">{i + 1}</span>
                      <Link to={`/jogadores/${c.player_id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                        {playerName(c.player_id)}
                      </Link>
                      <span className="num text-xs">
                        <Delta value={delta(c)} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </main>
    </Shell>
  )
}
