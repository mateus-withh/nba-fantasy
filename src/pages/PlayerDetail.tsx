import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Coins, Gauge, Target, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import Shell from '@/components/Shell'
import Delta from '@/components/Delta'
import TeamLogo from '@/components/TeamLogo'
import BidForm from '@/components/BidForm'
import TransferPanel from '@/components/TransferPanel'
import BackLink from '@/components/BackLink'
import NextGames from '@/components/NextGames'
import { GameTable, ScoreCards, withOpponents } from '@/components/RecentGames'
import PlayerShooting from '@/components/PlayerShooting'
import { teamColor } from '@/lib/teamColors'
import { feeOf } from '@/lib/economy'
import { buyConfirm, sellConfirm } from '@/lib/confirmTexts'
import { useConfirm } from '@/components/ConfirmDialog'
import { useRebuyFree } from '@/store/history'
import { useGames } from '@/store/games'
import { fmtDate } from '@/pages/Rounds'
import { hoops } from '@/lib/money'
import { initialsOf, splitName } from '@/lib/names'
import { headshotSources } from '@/lib/photos'
import { SLOT_LABEL, posLabel, positionsOf } from '@/lib/slots'
import { teamInfo } from '@/lib/teams'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { usePlayers } from '@/store/players'
import { usePlayerStats } from '@/store/playerStats'
import { usePrices } from '@/store/prices'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import { useMarket } from '@/store/games'
import { marketText } from '@/lib/market'
import { useScoring } from '@/store/scoring'
import { useInjuries } from '@/store/injuries'
import InjuryBadge from '@/components/InjuryBadge'
import type { Round, RoundStat, SlotKey } from '@/types'

const dec = (n: number, d: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })

const COLS = [
  ['points', 'PTS'],
  ['rebounds', 'REB'],
  ['assists', 'AST'],
  ['steals', 'STL'],
  ['blocks', 'BLK'],
  ['turnovers', 'TOV'],
] as const

type Played = { r: Round; s: RoundStat; fpg: number }

function smooth(p: [number, number][]) {
  if (p.length === 0) return ''
  let d = `M${p[0][0]},${p[0][1]}`
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]
    const b = p[i]
    const cx = (a[0] + b[0]) / 2
    d += ` C${cx},${a[1]} ${cx},${b[1]} ${b[0]},${b[1]}`
  }
  return d
}

function HeroPhoto({ srcs, initials }: { srcs: string[]; initials: string }) {
  const [i, setI] = useState(0)
  if (i >= srcs.length) {
    return <div className="absolute inset-0 grid place-items-center text-7xl font-extrabold text-fg/25">{initials}</div>
  }
  return (
    <img
      src={srcs[i]}
      alt=""
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setI(i + 1)}
      className="absolute bottom-0 left-1/2 w-[150%] max-w-none -translate-x-1/2"
    />
  )
}

function Spark({ values, color, id }: { values: number[]; color: string; id: string }) {
  if (values.length < 2) return <div className="mt-3 h-[46px]" />
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const pts: [number, number][] = values.map((v, i) => [i * (200 / (values.length - 1)), 54 - ((v - min) / span) * 46])
  const d = smooth(pts)
  return (
    <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="mt-3 h-[46px] w-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".3" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L200,60 L0,60Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function TrendChart({ data }: { data: { n: number; v: number }[] }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  const [range, setRange] = useState('all')
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    setW(el.clientWidth)
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const list = range === 'all' ? data : data.slice(-Number(range))
  const n = list.length
  const H = 200
  const L = 34
  const B = 26
  const T = 12
  const top = Math.max(10, Math.ceil(Math.max(...list.map((d) => d.v), 1) / 10) * 10)
  const x = (i: number) => (n === 1 ? (L + w - 10) / 2 : L + (i * (w - L - 10)) / (n - 1))
  const y = (v: number) => T + (H - T - B) * (1 - v / top)
  const pts: [number, number][] = list.map((d, i) => [x(i), y(d.v)])
  const d = smooth(pts)

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl">Tendência de fantasy por jogo</h2>
        <select aria-label="Intervalo" className="input w-auto" value={range} onChange={(e) => setRange(e.target.value)}>
          <option value="all">Todas as rodadas</option>
          <option value="8">Últimas 8 rodadas</option>
          <option value="6">Últimas 6 rodadas</option>
          <option value="4">Últimas 4 rodadas</option>
        </select>
      </div>
      <div ref={box} className="relative mt-3">
        <svg width={w} height={H} className="block" role="img" aria-label="Gráfico de pontos fantasy por jogo, rodada a rodada">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <text x="0" y={y(top * t) + 4} fontSize="10" fill="rgb(255 255 255 / 0.62)">
                {Math.round(top * t)}
              </text>
              <line x1={L} x2={w} y1={y(top * t)} y2={y(top * t)} stroke="rgb(255 255 255 / 0.12)" />
            </g>
          ))}
          <defs>
            <linearGradient id="trendfill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#a9bbff" stopOpacity=".35" />
              <stop offset="1" stopColor="#a9bbff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {n > 1 && <path d={`${d} L${x(n - 1)},${y(0)} L${x(0)},${y(0)}Z`} fill="url(#trendfill)" />}
          {n > 1 && <path d={d} fill="none" stroke="#a9bbff" strokeWidth="2.5" />}
          {list.map((p, i) => (
            <g key={p.n}>
              <text x={x(i)} y={H - 6} fontSize="10" textAnchor="middle" fill="rgb(255 255 255 / 0.62)">
                R{p.n}
              </text>
              <circle cx={x(i)} cy={y(p.v)} r="4.5" fill="#0b1356" stroke="#a9bbff" strokeWidth="2" />
              <circle
                cx={x(i)}
                cy={y(p.v)}
                r="16"
                fill="transparent"
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onClick={() => setHover(i)}
              />
            </g>
          ))}
        </svg>
        {hover !== null && list[hover] && (
          <div
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-surface px-2.5 py-1.5 text-xs"
            style={{ left: Math.min(Math.max(x(hover) - 50, 0), Math.max(0, w - 130)), top: Math.max(0, y(list[hover].v) - 50) }}
          >
            Rodada {list[hover].n}
            <br />
            <b>{dec(list[hover].v, 2)} por jogo</b>
          </div>
        )}
      </div>
    </section>
  )
}

function Donut({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0) || 1
  const C = 2 * Math.PI * 46
  let offset = 0
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-[130px] w-[130px] shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden>
          {parts.map((p) => {
            const len = (C * Math.max(0, p.value)) / total
            const el = (
              <circle
                key={p.label}
                cx="60"
                cy="60"
                r="46"
                fill="none"
                stroke={p.color}
                strokeWidth="12"
                strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 60 60)"
              />
            )
            offset += len
            return el
          })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <span className="text-[9px] text-muted">Total</span>
          <b className="num text-xl">{dec(total, 0)}</b>
        </div>
      </div>
      <ul className="grid flex-1 gap-2 text-xs">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <i className="h-2 w-2 rounded-full" style={{ background: p.color }} />
            {p.label}
            <b className="num ml-auto">{dec((Math.max(0, p.value) / total) * 100, 0)}%</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-sm last:border-0">
      <span className="text-muted">{label}</span>
      <b className="num text-right font-semibold">{children}</b>
    </div>
  )
}

export default function PlayerDetail() {
  const { id = '' } = useParams()
  const injury = useInjuries((st) => st.byPlayer.get(id))
  const me = useAuth((s) => s.session?.user.id)
  const { players, load: loadPlayers } = usePlayers()
  const { slots, wallets, profiles, load: loadRoster, buy, sell } = useRoster()
  const { rounds, load: loadRounds } = useRounds()
  const changes = usePrices((s) => s.changes)
  const bids = useBids((s) => s.bids)
  const { stats, recent, logs, loadRecent, loadLogs, load: loadStats } = usePlayerStats()
  const calendar = useGames((s) => s.games)
  const eco = useGames((s) => s.eco)
  const [ask, dialog] = useConfirm()
  const rebuy = useRebuyFree(me)
  const { weights, load: loadWeights } = useScoring()
  const [perGame, setPerGame] = useState(false)
  const [bidding, setBidding] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const market = useMarket()
  const marketOpen = market.open

  useEffect(() => {
    void loadPlayers()
    void loadRoster()
    void loadRounds()
    void loadStats(id)
    void loadRecent(id)
    void loadLogs(id)
    void loadWeights()
  }, [id, loadPlayers, loadRoster, loadRounds, loadStats, loadRecent, loadLogs, loadWeights])

  const player = players.find((p) => p.id === id)
  if (!player) {
    return (
      <Shell>
        <main className="mx-auto max-w-4xl px-5 py-8">
          <p className="text-muted">{players.length === 0 ? 'Carregando jogador…' : 'Jogador não encontrado.'}</p>
          <Link to="/jogadores" className="link mt-3 inline-block text-sm">
            Voltar para Jogadores
          </Link>
        </main>
      </Shell>
    )
  }

  // ----- dados do jogador -----
  const mine = new Map(stats.filter((s) => s.player_id === id).map((s) => [s.round_id, s]))
  const rows = rounds
    .filter((r) => r.status === 'closed' || mine.has(r.id))
    .map((r) => ({ r, s: mine.get(r.id), c: changes.find((c) => c.player_id === id && c.round_id === r.id) }))
  const played: Played[] = rows
    .filter((x): x is typeof x & { s: RoundStat } => !!x.s && x.s.games > 0)
    .map((x) => ({ r: x.r, s: x.s, fpg: x.s.fantasy / x.s.games }))
  const asc = [...played].reverse()
  const games = played.reduce((a, x) => a + x.s.games, 0)
  const avg = games ? played.reduce((a, x) => a + x.s.fantasy, 0) / games : 0
  const last3 = played.slice(0, 3)
  const last3Games = last3.reduce((a, x) => a + x.s.games, 0)
  const last3Avg = last3Games ? last3.reduce((a, x) => a + x.s.fantasy, 0) / last3Games : 0
  const perGameOf = (get: (s: RoundStat) => number, list: Played[]) => {
    const g = list.reduce((a, x) => a + x.s.games, 0)
    return g ? list.reduce((a, x) => a + get(x.s), 0) / g : 0
  }
  const tot = (k: 'points' | 'rebounds' | 'assists' | 'steals' | 'blocks' | 'turnovers') =>
    played.reduce((a, x) => a + x.s[k], 0)

  const kpis: { label: string; get: (s: RoundStat) => number; color: string }[] = [
    { label: 'Fantasy por jogo', get: (s) => s.fantasy, color: '#a9bbff' },
    { label: 'Pontos por jogo', get: (s) => s.points, color: '#ffffff' },
    { label: 'Rebotes por jogo', get: (s) => s.rebounds, color: '#6ee7b7' },
    { label: 'Assistências por jogo', get: (s) => s.assists, color: '#8fd3ff' },
  ]

  const w = weights.find((x) => x.position === player.position)
  const parts = w
    ? [
        { label: 'Pontos', value: tot('points') * w.points, color: '#a9bbff' },
        { label: 'Rebotes', value: tot('rebounds') * w.rebounds, color: '#ffffff' },
        { label: 'Assistências', value: tot('assists') * w.assists, color: '#6ee7b7' },
        { label: 'Roubos', value: tot('steals') * w.steals, color: '#8fd3ff' },
        { label: 'Bloqueios', value: tot('blocks') * w.blocks, color: '#c4b5fd' },
      ]
    : []
  const errorsCost = w ? tot('turnovers') * w.turnovers : 0
  // Bônus (bola de 3, duplo-duplo, triplo-duplo): o que sobra entre o fantasy real e a conta dos pesos
  const bonusTotal = w ? played.reduce((a, x) => a + x.s.fantasy, 0) - (parts.reduce((a, p) => a + p.value, 0) - errorsCost) : 0
  if (bonusTotal > 0.5) parts.push({ label: 'Bônus', value: bonusTotal, color: '#fcd34d' })

  const best = played.reduce<Played | null>((b, x) => (!b || x.fpg > b.fpg ? x : b), null)
  const playerChanges = changes.filter((c) => c.player_id === id).map((c) => ({ c, d: c.new_price - c.old_price }))
  const bestRise = playerChanges.reduce<(typeof playerChanges)[number] | null>((b, x) => (x.d > 0 && (!b || x.d > b.d) ? x : b), null)
  const worstFall = playerChanges.reduce<(typeof playerChanges)[number] | null>((b, x) => (x.d < 0 && (!b || x.d < b.d) ? x : b), null)
  const above = played.filter((x) => x.fpg >= avg).length
  const roundNumber = (rid: string) => rounds.find((r) => r.id === rid)?.number

  // ----- negociação -----
  const ownerId = slots.find((s) => s.player_id === id)?.user_id
  const mySlot = slots.find((s) => s.player_id === id && s.user_id === me)?.slot
  const mySlots = new Set<SlotKey>([
    ...slots.filter((s) => s.user_id === me).map((s) => s.slot),
    ...bids.filter((b) => b.bidder_id === me && b.status === 'open').map((b) => b.slot),
  ])
  const cash = wallets.find((x) => x.user_id === me)?.cash ?? 0
  const openBid = bids.some((b) => b.status === 'open' && b.player_id === id)
  const ownerText = !ownerId
    ? 'Livre no mercado'
    : ownerId === me
      ? 'No seu elenco'
      : `No elenco de ${profiles.find((p) => p.id === ownerId)?.display_name ?? 'outro jogador'}`
  const lastChange = changes.find((c) => c.player_id === id)
  const pricePct = Math.max(0, Math.min(1, (player.price - 3000) / 9000))
  const [first, last] = splitName(player.name)
  const teamName = teamInfo(player.nba_team)?.name ?? player.nba_team
  const lines = withOpponents(recent, calendar, player.nba_team)
  const names = new Map(profiles.map((p) => [p.id, p.display_name]))

  const negotiate = (cls: string) => (
    <div className={cls}>
      <section className="card p-5">
        <h3 className="font-display text-xl">Negociar</h3>
        <p className="mt-2 text-sm text-muted">
          {marketText(market)}. Você leva os pontos dos jogos que começarem depois da compra.
          {eco.buy_fee_pct > 0 && ` Toda compra tem taxa de ${eco.buy_fee_pct.toLocaleString('pt-BR')}% (${rebuy(player.id) ? 'isenta nesse jogador, porque você o vendeu há pouco' : `${hoops(feeOf(player.price, eco))} nesse jogador`}).`}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {!ownerId && player.active && (
            <>
              {positionsOf(player).map((ps) => (
                <button
                  key={ps}
                  className="btn btn-sm"
                  disabled={!marketOpen || mySlots.has(ps) || cash < player.price + (rebuy(player.id) ? 0 : feeOf(player.price, eco))}
                  onClick={async () => {
                    if (!(await ask(buyConfirm(player, ps, cash, eco, rebuy(player.id))))) return
                    setActionError(await buy(player.id, ps))
                  }}
                >
                  {player.position2 ? `Comprar ${ps}` : 'Comprar'}
                </button>
              ))}
              <button
                className="btn-ghost btn-sm"
                disabled={!marketOpen || mySlots.has('SIXTH') || cash < player.price + (rebuy(player.id) ? 0 : feeOf(player.price, eco))}
                onClick={async () => {
                  if (!(await ask(buyConfirm(player, 'SIXTH', cash, eco, rebuy(player.id))))) return
                  setActionError(await buy(player.id, 'SIXTH'))
                }}
              >
                6º homem
              </button>
            </>
          )}
          {ownerId && ownerId !== me && player.active &&
            (openBid ? (
              <span className="text-sm text-muted">Já existe um lance aberto por ele.</span>
            ) : (
              <button className="btn-ghost btn-sm" disabled={!marketOpen} onClick={() => setBidding(true)}>
                Dar lance
              </button>
            ))}
          {mySlot && (
            <button
              className="btn btn-sm"
              disabled={!marketOpen}
              onClick={async () => {
                if (!(await ask(sellConfirm(player, mySlot, cash)))) return
                setActionError(await sell(mySlot))
              }}
            >
              Vender por {hoops(player.price)}
            </button>
          )}
        </div>
        {actionError && (
          <p role="alert" className="mt-3 text-sm">
            {actionError}
          </p>
        )}
      </section>
      {bidding && <BidForm key={player.id} player={player} onDone={() => setBidding(false)} />}
    </div>
  )

  return (
    <Shell>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <BackLink fallback="/jogadores" label="Jogadores" />

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="flex min-w-0 flex-col gap-4">
            {/* Herói: foto, nome grande, selos e placares das últimas partidas */}
            <section className="card relative overflow-hidden">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{ background: `radial-gradient(circle at 16% 45%, ${teamColor(player.nba_team)}99, transparent 55%)` }}
              />
              <span
                aria-hidden
                className="font-display pointer-events-none absolute right-5 top-2 select-none text-[9rem] font-extrabold leading-none text-fg/[0.04]"
              >
                {posLabel(player)}
              </span>
              <div className="relative grid md:grid-cols-[18rem_1fr]">
                <div className="relative h-[22rem] overflow-hidden md:h-auto md:min-h-[26rem]">
                  <div aria-hidden className="absolute inset-x-8 bottom-0 top-14 rounded-full bg-raised/40" />
                  <HeroPhoto
                    key={player.id}
                    srcs={player.nba_id ? headshotSources(player.nba_id, true) : []}
                    initials={initialsOf(player.name)}
                  />
                </div>
                <div className="flex flex-col gap-5 p-6 md:py-8 md:pl-2">
                  <div>
                    <span className="inline-flex overflow-hidden rounded-md border border-line text-[11px] font-bold tracking-wider">
                      {positionsOf(player).map((p, i) => (
                        <i key={p} className={`px-2.5 py-1 not-italic ${i === 0 ? 'bg-white text-accent-ink' : 'bg-black/30 text-fg/80'}`}>
                          {p}
                        </i>
                      ))}
                    </span>
                    <h1 className="font-display mt-2 text-5xl font-extrabold uppercase leading-[0.95] tracking-tight sm:text-6xl">
                      {first}
                      <br />
                      {last}
                    </h1>
                    <div className="mt-3 flex items-center gap-2.5 text-sm text-muted">
                      <TeamLogo key={player.nba_team} abbr={player.nba_team} size={28} />
                      {teamName}
                    </div>
                    {injury && (
                      <p className={`inj-line is-${injury.status} mt-3`}>
                        <InjuryBadge injury={injury} />
                        <span>{[injury.detail, injury.return_date ? `retorno: ${injury.return_date}` : null].filter(Boolean).join(' · ') || (injury.status === 'out' ? 'Fora dos próximos jogos' : 'Status incerto')}</span>
                      </p>
                    )}
                  </div>

                  <dl className="grid grid-cols-3 gap-3">
                    {[
                      { icon: Coins, label: 'Preço (Hoops)', value: dec(player.price, 0), sub: lastChange ? `${lastChange.new_price - lastChange.old_price >= 0 ? '▲' : '▼'} ${hoops(Math.abs(lastChange.new_price - lastChange.old_price))}` : 'sem variação' },
                      { icon: Trophy, label: 'Jogos', value: String(games), sub: 'nas rodadas' },
                      { icon: Gauge, label: 'Fantasy/jogo', value: games ? dec(avg, 1) : '—', sub: last3Games ? `últ. 3: ${dec(last3Avg, 1)}` : 'sem dados' },
                    ].map(({ icon: Icon, label, value, sub }) => (
                      <div key={label} className="rounded-2xl border border-line bg-white/[0.07] px-3 py-3 text-center backdrop-blur-sm">
                        <Icon size={16} className="mx-auto text-accent" aria-hidden />
                        <dd className="num mt-1 text-xl font-extrabold leading-tight">{value}</dd>
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</dt>
                        <p className="mt-0.5 text-[10px] text-muted">{sub}</p>
                      </div>
                    ))}
                  </dl>

                  <div>
                    <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Últimas partidas</h2>
                    <ScoreCards player={player} lines={lines} me={me} names={names} />
                  </div>
                </div>
              </div>
            </section>

            {negotiate('lg:hidden')}

            <GameTable player={player} lines={lines} me={me} names={names} avg={avg} />

            <PlayerShooting logs={logs} />


            {/* Indicadores com minigráficos */}
            {played.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {kpis.map((k, i) => {
                  const overall = perGameOf(k.get, played)
                  const l3 = perGameOf(k.get, last3)
                  const pct = overall ? ((l3 - overall) / overall) * 100 : 0
                  return (
                    <section key={k.label} className="card p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{k.label}</p>
                      <p className="num mt-2 text-2xl font-bold">{dec(overall, 1)}</p>
                      <p className="mt-1 text-xs text-muted">
                        Últimas 3 rodadas:{' '}
                        <span className={pct >= 0 ? 'text-up' : 'text-down'}>
                          {pct >= 0 ? '▲' : '▼'} {dec(Math.abs(pct), 1)}%
                        </span>
                      </p>
                      <Spark values={asc.map((x) => k.get(x.s) / x.s.games)} color={k.color} id={`k${i}`} />
                    </section>
                  )
                })}
              </div>
            )}

            {played.length > 0 && <TrendChart data={asc.map((x) => ({ n: x.r.number, v: x.fpg }))} />}

            {played.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2">
                <section className="card p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl">Rodadas recentes</h3>
                  </div>
                  <ul className="mt-3">
                    {played.slice(0, 4).map((x) => (
                      <li key={x.r.id} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-raised text-xs font-bold">
                          R{x.r.number}
                        </span>
                        <div className="min-w-0 flex-1">
                          <Link to={`/rodadas/${x.r.id}`} className="font-medium hover:underline">
                            Rodada {x.r.number}
                          </Link>
                          <p className="text-xs text-muted">
                            {x.s.points} PTS, {x.s.rebounds} REB, {x.s.assists} AST em {x.s.games} {x.s.games === 1 ? 'jogo' : 'jogos'}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="num font-bold">{dec(x.fpg, 1)}</p>
                          <p className={`text-xs ${x.fpg >= avg ? 'text-up' : 'text-down'}`}>
                            {x.fpg >= avg ? '▲ acima da média' : '▼ abaixo da média'}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="card p-5">
                  <h3 className="font-display text-xl">De onde vêm os pontos</h3>
                  <div className="mt-4">
                    {parts.length > 0 ? <Donut parts={parts} /> : <p className="text-sm text-muted">Carregando pesos…</p>}
                  </div>
                  {w && (
                    <p className="mt-3 text-xs text-muted">
                      Com os pesos atuais da posição. Os erros descontaram {dec(errorsCost, 1)} pontos no total.
                    </p>
                  )}
                </section>
              </div>
            )}

            {played.length === 0 && (
              <section className="card p-6 text-sm text-muted">
                Ainda não há estatísticas desse jogador. Os gráficos e as médias aparecem depois que a primeira rodada em que ele jogou for fechada.
              </section>
            )}
          </div>

          {/* Coluna lateral */}
          <div className="flex min-w-0 flex-col gap-4">
            <section className="card p-5">
              <h3 className="font-display text-xl">Resumo das rodadas</h3>
              <div className="mt-4 flex items-center gap-4">
                <div className="relative h-[110px] w-[110px] shrink-0">
                  <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden>
                    <circle cx="60" cy="60" r="52" fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="9" />
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      stroke="#a9bbff"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={`${327 * pricePct} 327`}
                      transform="rotate(-90 60 60)"
                    />
                  </svg>
                  <div className="absolute inset-0 grid place-content-center text-center">
                    <b className="num text-2xl">{Math.round(pricePct * 100)}%</b>
                    <span className="text-[9px] text-muted">do teto de preço</span>
                  </div>
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  {COLS.map(([k, label]) => (
                    <div key={k} className="flex items-center justify-between py-1">
                      <span className="text-muted">{label}</span>
                      <b className="num">{games ? dec(tot(k) / games, 1) : '—'}</b>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-2 text-xs text-muted">Médias por jogo nas rodadas em que ele jogou.</p>
            </section>

            <section className="card p-5">
              <h3 className="font-display text-xl">Informações do jogador</h3>
              <div className="mt-2">
                <Row label="Time">{teamName}</Row>
                <Row label="Posição">{positionsOf(player).map((p) => SLOT_LABEL[p]).join(' / ')}</Row>
                <Row label="Dono">{ownerText}</Row>
                <Row label="Preço atual">{hoops(player.price)}</Row>
                <Row label="Última variação">
                  <Delta value={lastChange ? lastChange.new_price - lastChange.old_price : undefined} />
                </Row>
              </div>
              {w && (
                <>
                  <h4 className="mt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Pontuação da posição</h4>
                  <div className="mt-1">
                    <Row label="Ponto">{`×${dec(w.points, 2)}`}</Row>
                    <Row label="Rebote">{`×${dec(w.rebounds, 2)}`}</Row>
                    <Row label="Assistência">{`×${dec(w.assists, 2)}`}</Row>
                    <Row label="Roubo">{`×${dec(w.steals, 2)}`}</Row>
                    <Row label="Bloqueio">{`×${dec(w.blocks, 2)}`}</Row>
                    <Row label="Erro">{`-${dec(w.turnovers, 2)}`}</Row>
                  </div>
                </>
              )}
            </section>

            {negotiate('hidden lg:block')}

            <NextGames player={player} />

            <TransferPanel player={player} />

            {played.length > 0 && (
              <section className="card p-5">
                <h3 className="font-display text-xl">Destaques</h3>
                <ul className="mt-3 grid gap-3 text-sm">
                  {best && (
                    <li className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raised">
                        <Trophy size={16} aria-hidden />
                      </span>
                      <div>
                        <b>Melhor rodada</b>
                        <p className="text-xs text-muted">
                          Rodada {best.r.number}, {dec(best.fpg, 2)} fantasy por jogo
                        </p>
                      </div>
                    </li>
                  )}
                  {bestRise && (
                    <li className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raised">
                        <TrendingUp size={16} aria-hidden />
                      </span>
                      <div>
                        <b>Maior valorização</b>
                        <p className="text-xs text-muted">
                          +{hoops(bestRise.d)} na rodada {roundNumber(bestRise.c.round_id)}
                        </p>
                      </div>
                    </li>
                  )}
                  {worstFall && (
                    <li className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raised">
                        <TrendingDown size={16} aria-hidden />
                      </span>
                      <div>
                        <b>Maior queda</b>
                        <p className="text-xs text-muted">
                          {hoops(worstFall.d)} na rodada {roundNumber(worstFall.c.round_id)}
                        </p>
                      </div>
                    </li>
                  )}
                  <li className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raised">
                      <Target size={16} aria-hidden />
                    </span>
                    <div>
                      <b>Regularidade</b>
                      <p className="text-xs text-muted">
                        Acima da própria média em {above} de {played.length} {played.length === 1 ? 'rodada' : 'rodadas'}
                      </p>
                    </div>
                  </li>
                </ul>
              </section>
            )}
          </div>
        </div>

        {/* Tabela completa */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Rodada a rodada</h2>
          <div className="flex gap-2">
            <button className="chip" aria-pressed={!perGame} onClick={() => setPerGame(false)}>
              Total da rodada
            </button>
            <button className="chip" aria-pressed={perGame} onClick={() => setPerGame(true)}>
              Média por jogo
            </button>
          </div>
        </div>

        <div className="card mt-3 overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="px-4 py-3">Rodada</th>
                <th className="px-3 py-3 text-right">Jogos</th>
                {COLS.map(([, label]) => (
                  <th key={label} className="px-3 py-3 text-right">
                    {label}
                  </th>
                ))}
                <th className="px-3 py-3 text-right">Fantasy</th>
                <th className="px-3 py-3 text-right">Por jogo</th>
                <th className="px-3 py-3 text-right">Preço depois</th>
                <th className="px-4 py-3 text-right">Var.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ r, s, c }) => (
                <tr key={r.id} className="border-b border-line last:border-0 hover:bg-raised/60">
                  <td className="px-4 py-3">
                    <Link to={`/rodadas/${r.id}`} className="link" title={`Semana de ${fmtDate(r.starts_on)}`}>
                      Rodada {r.number}
                    </Link>
                  </td>
                  {s ? (
                    <>
                      <td className="num px-3 py-3 text-right">{s.games}</td>
                      {COLS.map(([k]) => (
                        <td key={k} className="num px-3 py-3 text-right">
                          {perGame && s.games > 0 ? dec(s[k] / s.games, 1) : s[k]}
                        </td>
                      ))}
                      <td className="num px-3 py-3 text-right font-semibold">{dec(s.fantasy, 2)}</td>
                      <td className="num px-3 py-3 text-right">{s.games > 0 ? dec(s.fantasy / s.games, 2) : '—'}</td>
                    </>
                  ) : (
                    <td colSpan={COLS.length + 3} className="px-3 py-3 text-muted">
                      Não jogou nessa rodada (ou sem estatísticas lançadas).
                    </td>
                  )}
                  <td className="num px-3 py-3 text-right">{c ? hoops(c.new_price) : '—'}</td>
                  <td className="num px-4 py-3 text-right text-xs">
                    <Delta value={c ? c.new_price - c.old_price : undefined} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="p-6 text-sm text-muted">
              Ainda não há rodadas fechadas. As estatísticas aparecem aqui depois que a primeira rodada for fechada.
            </p>
          )}
        </div>
      </main>
      {dialog}
    </Shell>
  )
}
