import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Shell from '@/components/Shell'
import BackLink from '@/components/BackLink'
import TeamLogo from '@/components/TeamLogo'
import { Photo } from '@/components/RosterDeck'
import InjuryBadge, { injuryText } from '@/components/InjuryBadge'
import { zonedTime } from '@/lib/market'
import { hoops } from '@/lib/money'
import { EXTRA_COLS } from '@/lib/shooting'
import { splitName } from '@/lib/names'
import { posLabel } from '@/lib/slots'
import { supabase } from '@/lib/supabase'
import { teamColor } from '@/lib/teamColors'
import type { CSSProperties } from 'react'
import { teamInfo } from '@/lib/teams'
import { useAuth } from '@/store/auth'
import { useGames } from '@/store/games'
import { useInjuries } from '@/store/injuries'
import { useMarketStats } from '@/store/marketStats'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import type { Player } from '@/types'

interface Line {
  player_id: string
  points: number
  rebounds: number
  assists: number
  steals: number
  blocks: number
  turnovers: number
  fantasy: number
  minutes: number | null
  starter: boolean | null
  fg3m: number | null
}

const BRT = 'America/Sao_Paulo'
const dec = (n: number, d = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })

/** Uma faixa do time com as cartas dos jogadores e uma setinha para ver mais */
function TeamRow({
  team,
  players,
  lines,
  ownerOf,
  played,
  sum,
}: {
  team: string
  players: Player[]
  lines: Map<string, Line>
  ownerOf: (id: string) => string
  played: boolean
  sum?: number
}) {
  const box = useRef<HTMLUListElement>(null)
  const injuries = useInjuries((s) => s.byPlayer)
  const mstats = useMarketStats((s) => s.byPlayer)
  const [edge, setEdge] = useState({ left: false, right: false })

  const measure = () => {
    const el = box.current
    if (!el) return
    setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
  }
  useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [players.length])

  const go = (dir: 1 | -1) => box.current?.scrollBy({ left: dir * box.current.clientWidth * 0.9, behavior: 'smooth' })
  const name = teamInfo(team)?.name ?? team

  return (
    <section aria-label={`Jogadores do ${name}`} className="card relative overflow-hidden">
      <span aria-hidden className="block h-[5px]" style={{ background: teamColor(team) }} />
      <div className="flex flex-wrap items-center gap-3 px-4 pt-4">
        <span
          className="grid h-12 w-12 place-items-center rounded-full border-[3px] bg-raised"
          style={{ borderColor: teamColor(team) }}
        >
          <TeamLogo abbr={team} size={32} />
        </span>
        <div className="leading-tight">
          <h2 className="font-display text-xl">{name}</h2>
          <span className="text-xs text-muted">
            {players.length} {players.length === 1 ? 'jogador' : 'jogadores'} do app
          </span>
        </div>
        {sum != null && (
          <span className="ml-auto rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">
            Fantasy do time <b className="num ml-1 text-sm">{dec(sum)}</b>
          </span>
        )}
      </div>

      {players.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted">
          {played ? 'Nenhum jogador desse time pontuou nesse jogo.' : 'Nenhum jogador desse time está no jogo.'}
        </p>
      ) : (
        <div className="relative">
          <ul
            ref={box}
            onScroll={measure}
            className="flex scroll-pl-4 snap-x gap-3 overflow-x-auto px-4 pb-4 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {players.map((p) => {
              const l = lines.get(p.id)
              const [first, last] = splitName(p.name)
              const owner = ownerOf(p.id)
              const injury = played ? undefined : injuries.get(p.id) // lesão de hoje só importa em jogo que ainda vem
              const avg = mstats.get(p.id)?.avg
              const style = { '--tc': teamColor(team) } as CSSProperties
              return (
                <li key={p.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[18.6%]">
                  <article className={`pcard ${p.active ? '' : 'is-off'}`} style={style}>
                    <Link to={`/jogadores/${p.id}`} className="pcard-face" aria-label={`${p.name}: ver página do jogador`}>
                      <span className="deck-bg" />
                      <span className="deck-photo">
                        <Photo player={p} />
                      </span>
                      <span className="deck-slot pcard-pos">{posLabel(p)}</span>
                      <InjuryBadge injury={injury} className="deck-inj" />
                      <span className="deck-avg">
                        <b>{l ? dec(l.fantasy) : avg == null ? '–' : dec(avg)}</b>
                        <i>{l ? 'NO JOGO' : 'FANTASY/JOGO'}</i>
                      </span>
                      <span className="pcard-info">
                        <span className="pcard-first">{first}</span>
                        <span className="pcard-last">{last}</span>
                        <span className="pcard-price">
                          <b>{hoops(p.price)}</b>
                        </span>
                        <span className="pcard-next">
                          {l ? (
                            <span className="num">
                              {l.points} pts · {l.rebounds} reb · {l.assists} ast
                            </span>
                          ) : injury ? (
                            <span className="min-w-0 truncate" title={injuryText(injury)}>
                              {injury.detail ?? (injury.status === 'out' ? 'Fora' : 'Dúvida')}
                            </span>
                          ) : (
                            <span>Sem estatísticas ainda</span>
                          )}
                        </span>
                        <span className={`pcard-own ${owner === 'Livre' ? 'is-free' : owner === 'Você' ? 'is-me' : ''}`}>
                          {!p.active ? 'Inativo' : owner === 'Livre' || owner === 'Você' ? owner : `Dono: ${owner}`}
                        </span>
                      </span>
                    </Link>
                  </article>
                </li>
              )
            })}
          </ul>
          {edge.left && (
            <button
              type="button"
              aria-label="Ver jogadores anteriores"
              onClick={() => go(-1)}
              className="absolute left-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-fg shadow hover:bg-raised"
            >
              <ChevronLeft size={20} aria-hidden />
            </button>
          )}
          {edge.right && (
            <button
              type="button"
              aria-label="Ver mais jogadores"
              onClick={() => go(1)}
              className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-fg shadow hover:bg-raised"
            >
              <ChevronRight size={20} aria-hidden />
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export default function GameDetail() {
  const { id } = useParams()
  const me = useAuth((s) => s.session?.user.id)
  const { games, tz, load: loadGames } = useGames()
  const { players, load: loadPlayers } = usePlayers()
  const { profiles, slots, load: loadRoster } = useRoster()
  const [lines, setLines] = useState<Map<string, Line>>(new Map())
  const [owners, setOwners] = useState<Map<string, string>>(new Map())
  const [ready, setReady] = useState(false)

  const loadMarketStats = useMarketStats((s) => s.load)
  const marketLoaded = useMarketStats((s) => s.loaded)
  const loadInjuries = useInjuries((s) => s.load)

  useEffect(() => {
    void loadGames()
    void loadPlayers()
    void loadRoster()
  }, [loadGames, loadPlayers, loadRoster])

  useEffect(() => {
    void loadInjuries()
    if (!marketLoaded) void loadMarketStats()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const game = games.find((g) => g.id === id)
  const gameDate = game?.game_date
  const gameTeams = game ? [game.home, game.away] : []
  const pool = players.filter((p) => gameTeams.includes(p.nba_team))
  const poolKey = pool.map((p) => p.id).join(',')

  useEffect(() => {
    if (!gameDate || pool.length === 0) return
    let alive = true
    ;(async () => {
      const ids = pool.map((p) => p.id)
      const base = 'player_id,points,rebounds,assists,steals,blocks,turnovers,fantasy'
      const run = async (cols: string): Promise<{ data: unknown; error: unknown }> =>
        supabase.from('game_logs').select(cols).eq('game_date', gameDate).in('player_id', ids)
      let res = await run(`${base},${EXTRA_COLS}`)
      if (res.error) res = await run(base)
      const own = await supabase.from('game_owners').select('player_id,user_id').eq('game_date', gameDate).in('player_id', ids)
      if (!alive) return
      const m = new Map<string, Line>()
      for (const r of (res.data as unknown as Record<string, unknown>[] | null) ?? []) {
        const n = (v: unknown) => (v == null ? null : Number(v))
        m.set(String(r.player_id), {
          player_id: String(r.player_id),
          points: Number(r.points ?? 0),
          rebounds: Number(r.rebounds ?? 0),
          assists: Number(r.assists ?? 0),
          steals: Number(r.steals ?? 0),
          blocks: Number(r.blocks ?? 0),
          turnovers: Number(r.turnovers ?? 0),
          fantasy: Number(r.fantasy ?? 0),
          minutes: n(r.minutes),
          starter: r.starter == null ? null : Boolean(r.starter),
          fg3m: n(r.fg3m),
        })
      }
      setLines(m)
      setOwners(new Map(((own.data as { player_id: string; user_id: string }[] | null) ?? []).map((o) => [o.player_id, o.user_id])))
      setReady(true)
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameDate, poolKey])

  if (!game) {
    return (
      <Shell>
        <main className="mx-auto max-w-5xl px-5 py-8">
          <BackLink fallback="/rodadas" label="Rodadas" />
          <p className="card mt-4 p-6 text-sm text-muted">
            {games.length === 0 ? 'Carregando o jogo…' : 'Jogo não encontrado.'}
          </p>
        </main>
      </Shell>
    )
  }

  const hm = game.tipoff ? /^(\d{1,2}:\d{2})/.exec(game.tipoff)?.[1] : null
  const at = hm ? zonedTime(game.game_date, hm, tz) : null
  const played = lines.size > 0
  const when = at
    ? at.toLocaleString('pt-BR', { timeZone: BRT, weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : new Date(`${game.game_date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })

  const nameOf = (uid: string) => (uid === me ? 'Você' : (profiles.find((p) => p.id === uid)?.display_name ?? 'Dono'))
  const ownerOf = (pid: string) => {
    const uid = owners.get(pid) ?? (played ? undefined : slots.find((s) => s.player_id === pid)?.user_id)
    return uid ? nameOf(uid) : 'Livre'
  }

  const rowFor = (team: string) => {
    const mine = pool.filter((p) => p.nba_team === team)
    const list = played
      ? mine.filter((p) => lines.has(p.id))
      : mine.filter((p) => p.active)
    return list.sort((a, b) => {
      const la = lines.get(a.id)
      const lb = lines.get(b.id)
      if (la && lb) {
        return (
          Number(lb.starter ?? false) - Number(la.starter ?? false) ||
          (lb.minutes ?? 0) - (la.minutes ?? 0) ||
          lb.fantasy - la.fantasy
        )
      }
      return b.price - a.price
    })
  }

  const total = (team: string) => rowFor(team).reduce((s, p) => s + (lines.get(p.id)?.fantasy ?? 0), 0)

  return (
    <Shell>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <BackLink fallback="/rodadas" label="Rodadas" />

        <header className="card relative mt-3 overflow-hidden">
          <span aria-hidden className="absolute inset-x-0 top-0 flex h-[6px]">
            <i className="flex-1" style={{ background: teamColor(game.home) }} />
            <i className="flex-1" style={{ background: teamColor(game.away) }} />
          </span>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 pb-4 pt-8">
            <span className="flex flex-col items-center gap-2">
              <span
                className="grid h-24 w-24 place-items-center rounded-full border-4 bg-raised"
                style={{ borderColor: teamColor(game.home) }}
              >
                <TeamLogo abbr={game.home} size={64} />
              </span>
              <b className="font-display text-4xl leading-none">{game.home}</b>
            </span>
            <span className="text-center text-[11px] font-bold uppercase tracking-[0.2em] text-muted">vs</span>
            <span className="flex flex-col items-center gap-2">
              <span
                className="grid h-24 w-24 place-items-center rounded-full border-4 bg-raised"
                style={{ borderColor: teamColor(game.away) }}
              >
                <TeamLogo abbr={game.away} size={64} />
              </span>
              <b className="font-display text-4xl leading-none">{game.away}</b>
            </span>
          </div>
          <p className="mx-5 mb-5 rounded-full bg-raised px-5 py-2 text-center text-sm font-semibold capitalize">
            {when}
            {at ? <span className="ml-2 text-xs font-normal normal-case text-muted">horário de Brasília</span> : ' · horário a definir'}
          </p>
        </header>

        <h1 className="font-display mt-6 text-3xl">{played ? 'Box score' : 'Jogadores do jogo'}</h1>
        <p className="mt-1 text-sm text-muted">
          {played
            ? 'Só os jogadores que existem no app. O número grande é o fantasy do jogo. Use a setinha para ver mais jogadores.'
            : 'Os jogos ainda não foram lançados. Aqui estão os jogadores do app desses dois times, com o dono de cada um.'}
        </p>

        {!ready && pool.length > 0 ? (
          <p className="card mt-4 p-5 text-sm text-muted">Carregando…</p>
        ) : (
          <div className="mt-4 space-y-4">
            {[game.home, game.away].map((t) => (
              <div key={t}>
                <TeamRow team={t} players={rowFor(t)} lines={lines} ownerOf={ownerOf} played={played} sum={played ? total(t) : undefined} />
              </div>
            ))}
          </div>
        )}
      </main>
    </Shell>
  )
}
