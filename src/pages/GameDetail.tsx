import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Shell from '@/components/Shell'
import BackLink from '@/components/BackLink'
import TeamLogo from '@/components/TeamLogo'
import { Photo } from '@/components/RosterDeck'
import { zonedTime } from '@/lib/market'
import { hoops } from '@/lib/money'
import { EXTRA_COLS } from '@/lib/shooting'
import { splitName } from '@/lib/names'
import { supabase } from '@/lib/supabase'
import { teamColor } from '@/lib/teamColors'
import { teamInfo } from '@/lib/teams'
import { useAuth } from '@/store/auth'
import { useGames } from '@/store/games'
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
}: {
  team: string
  players: Player[]
  lines: Map<string, Line>
  ownerOf: (id: string) => string
  played: boolean
}) {
  const box = useRef<HTMLUListElement>(null)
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
    <section
      aria-label={`Jogadores do ${name}`}
      className="dark-scope relative overflow-hidden rounded-2xl border border-line"
      style={{ background: `linear-gradient(100deg, ${teamColor(team)} 0%, rgb(8 14 70 / 0.94) 38%)` }}
    >
      <div className="flex items-center gap-3 px-4 pt-3">
        <TeamLogo abbr={team} size={36} />
        <h2 className="font-display text-xl leading-none">{name}</h2>
        <span className="ml-auto text-xs text-muted">
          {players.length} {players.length === 1 ? 'jogador' : 'jogadores'}
        </span>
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
              return (
                <li key={p.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[18.6%]">
                  <Link
                    to={`/jogadores/${p.id}`}
                    className="block overflow-hidden rounded-xl border border-white/15 bg-black/35 text-center hover:border-white/40"
                  >
                    <span className="block h-28 overflow-hidden bg-gradient-to-b from-white/10 to-transparent">
                      <span className="game-photo">
                        <Photo player={p} />
                      </span>
                    </span>
                    <span className="block px-2 pb-1 pt-1.5">
                      <span className="block truncate text-[11px] text-muted">{first}</span>
                      <span className="block truncate text-sm font-extrabold uppercase">{last}</span>
                    </span>
                    {l ? (
                      <span className="block border-t border-white/10 bg-black/30 px-2 py-2">
                        <b className="num block text-xl leading-none">{dec(l.fantasy)}</b>
                        <span className="num mt-1 block text-[11px] text-muted">
                          {l.points} pts · {l.rebounds} reb · {l.assists} ast
                        </span>
                        <span className="num block text-[11px] text-muted">
                          {l.steals} stl · {l.blocks} blk · {l.turnovers} tov
                        </span>
                        {(l.minutes != null || l.fg3m != null) && (
                          <span className="num block text-[11px] text-muted">
                            {l.minutes != null ? `${dec(l.minutes, 0)} min` : ''}
                            {l.minutes != null && l.fg3m != null ? ' · ' : ''}
                            {l.fg3m != null ? `${l.fg3m} ${l.fg3m === 1 ? 'bola' : 'bolas'} de 3` : ''}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="block border-t border-white/10 bg-black/30 px-2 py-2">
                        <b className="num block text-base leading-none">{hoops(p.price)}</b>
                        <span className="mt-1 block text-[11px] text-muted">Sem estatísticas ainda</span>
                      </span>
                    )}
                    <span
                      className={`block px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${
                        owner === 'Livre' ? 'text-up' : owner === 'Você' ? 'bg-white text-[#0b1356]' : 'text-muted'
                      }`}
                    >
                      {owner}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          {edge.left && (
            <button
              type="button"
              aria-label="Ver jogadores anteriores"
              onClick={() => go(-1)}
              className="absolute left-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/70 hover:bg-black"
            >
              <ChevronLeft size={20} aria-hidden />
            </button>
          )}
          {edge.right && (
            <button
              type="button"
              aria-label="Ver mais jogadores"
              onClick={() => go(1)}
              className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/70 hover:bg-black"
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

  useEffect(() => {
    void loadGames()
    void loadPlayers()
    void loadRoster()
  }, [loadGames, loadPlayers, loadRoster])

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

        <header className="card mt-3 overflow-hidden p-0">
          <div
            className="dark-scope grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 py-5"
            style={{ background: `linear-gradient(90deg, ${teamColor(game.home)} 0%, rgb(8 14 70 / 0.92) 32%, rgb(8 14 70 / 0.92) 68%, ${teamColor(game.away)} 100%)` }}
          >
            <span className="flex items-center gap-3">
              <TeamLogo abbr={game.home} size={56} />
              <b className="font-display text-4xl leading-none">{game.home}</b>
            </span>
            <span className="text-center text-[11px] font-bold uppercase tracking-[0.2em] text-accent">vs</span>
            <span className="flex items-center justify-end gap-3">
              <b className="font-display text-4xl leading-none">{game.away}</b>
              <TeamLogo abbr={game.away} size={56} />
            </span>
          </div>
          <p className="border-t border-line bg-fg/5 px-5 py-2 text-center text-sm font-semibold capitalize">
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
                <TeamRow team={t} players={rowFor(t)} lines={lines} ownerOf={ownerOf} played={played} />
                {played && (
                  <p className="mt-1 text-right text-xs text-muted">
                    Fantasy somado dos jogadores do app: <b className="num text-fg">{dec(total(t))}</b>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </Shell>
  )
}
