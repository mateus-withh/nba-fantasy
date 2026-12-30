import TeamLogo from '@/components/TeamLogo'
import { addDays, playsIn } from '@/lib/schedule'
import type { Game, GameOwner, Player } from '@/types'

const dec = (n: number, d: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const day = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export interface GameLine extends GameOwner {
  opp: string | null
  home: boolean
  /** time pelo qual ele jogou naquele dia (pode ser diferente do atual, se foi trocado) */
  team: string
}

/** Quem jogou contra `opp` naquela data (ou 1 dia antes/depois): é o time em que o jogador estava */
function teamAgainst(games: Game[], date: string, opp: string, isHome: boolean | null | undefined, fallback: string): string {
  for (const d of [date, addDays(date, 1), addDays(date, -1)]) {
    const g = games.find((x) => x.game_date === d && (isHome == null ? x.home === opp || x.away === opp : isHome ? x.away === opp : x.home === opp))
    if (g) return g.home === opp ? g.away : g.home
  }
  return fallback
}

/** Junta cada partida lançada com o adversário do calendário.
 *  A data do lançamento nem sempre bate com a do calendário (fuso, ou lançar no dia seguinte),
 *  então vale a mesma data e, na falta dela, o jogo do time no dia anterior ou seguinte. */
export function withOpponents(recent: GameOwner[], games: Game[], team: string): GameLine[] {
  const mine = games.filter((g) => playsIn(g, team))
  const claimed = new Set<string>()
  const found = new Map<string, Game>()
  const saved = (r: GameOwner) => r.opponent != null
  // 0º: adversário já gravado no banco (fase19) não precisa do calendário
  // 1º: mesma data, que tem prioridade
  for (const r of recent) {
    if (saved(r)) continue
    const m = mine.find((g) => g.game_date === r.game_date)
    if (m) {
      found.set(r.game_log_id, m)
      claimed.add(m.id)
    }
  }
  // 2º: quem ficou sem jogo procura 1 dia antes ou depois, sem pegar um jogo que já é de outra partida
  for (const r of recent) {
    if (saved(r) || found.has(r.game_log_id)) continue
    const near = [addDays(r.game_date, 1), addDays(r.game_date, -1)]
    for (const day of near) {
      const m = mine.find((g) => g.game_date === day && !claimed.has(g.id))
      if (m) {
        found.set(r.game_log_id, m)
        claimed.add(m.id)
        break
      }
    }
  }
  return recent.map((g) => {
    if (saved(g)) {
      return { ...g, opp: g.opponent ?? null, home: g.is_home ?? true, team: teamAgainst(games, g.game_date, g.opponent as string, g.is_home, team) }
    }
    const match = found.get(g.game_log_id)
    return {
      ...g,
      opp: match ? (match.home === team ? match.away : match.home) : null,
      home: match ? match.home === team : true,
      team,
    }
  })
}

export function ownerLabel(g: GameOwner, me: string | undefined, names: Map<string, string>) {
  if (!g.user_id) return 'Sem dono'
  if (g.user_id === me) return 'Você'
  return names.get(g.user_id) ?? 'Outro'
}

/** Placares grandes das últimas partidas (o número grande é o fantasy do jogo) */
export function ScoreCards({
  lines,
  me,
  names,
}: {
  player: Player
  lines: GameLine[]
  me: string | undefined
  names: Map<string, string>
}) {
  if (lines.length === 0) {
    return (
      <p className="rounded-2xl border border-line bg-fg/5 p-4 text-sm text-muted">
        Nenhuma partida lançada ainda. Elas aparecem aqui quando você importar os jogos de um dia.
      </p>
    )
  }
  return (
    <ul className="grid gap-2.5">
      {lines.slice(0, 3).map((g) => (
        <li
          key={g.game_log_id}
          className="relative grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-3 overflow-hidden rounded-2xl border border-line bg-gradient-to-r from-fg/10 to-white/[0.03] px-4 py-2.5"
        >
          <TeamLogo key={g.team} abbr={g.team} size={40} />
          <div className="text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              {day(g.game_date)} · {g.opp ? `${g.home ? 'vs' : '@'} ${g.opp}` : 'jogo'} · {ownerLabel(g, me, names)}
            </p>
            <p className="num font-display text-4xl font-extrabold leading-none tracking-wider drop-shadow-[0_0_14px_rgb(169_187_255/0.55)]">
              {dec(g.fantasy, 1)}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              {g.points} PTS · {g.rebounds} REB · {g.assists} AST
            </p>
          </div>
          {g.opp ? <TeamLogo key={g.opp} abbr={g.opp} size={40} /> : <span />}
        </li>
      ))}
    </ul>
  )
}

/** Tabela das últimas partidas, embaixo do herói */
export function GameTable({
  lines,
  me,
  names,
  avg,
  bare = false,
}: {
  player: Player
  lines: GameLine[]
  me: string | undefined
  names: Map<string, string>
  avg: number
  /** sem o cartão e o título (para ficar dentro de uma aba) */
  bare?: boolean
}) {
  if (lines.length === 0) return null
  const cols = [
    ['points', 'PTS'],
    ['rebounds', 'REB'],
    ['assists', 'AST'],
    ['steals', 'STL'],
    ['blocks', 'BLK'],
    ['turnovers', 'TOV'],
  ] as const
  const Wrap = bare ? 'div' : 'section'
  return (
    <Wrap className={bare ? undefined : 'card p-5'}>
      {!bare && (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl">Últimas partidas</h2>
          <span className="text-xs text-muted">Pontos fantasy da vaga em que ele estava no elenco do dono</span>
        </div>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-separate border-spacing-y-1.5 text-sm">
          <thead>
            <tr className="text-left">
              <th className="px-3 pb-1">Data</th>
              <th className="px-3 pb-1">Jogo</th>
              <th className="px-3 pb-1 text-right">Fantasy</th>
              {cols.map(([, label]) => (
                <th key={label} className="px-3 pb-1 text-right">
                  {label}
                </th>
              ))}
              <th className="px-3 pb-1">Dono</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((g) => (
              <tr key={g.game_log_id} className="bg-fg/6">
                <td className="num rounded-l-xl px-3 py-2.5">{day(g.game_date)}</td>
                <td className="px-3 py-2.5">
                  <span className="flex items-center gap-2">
                    <TeamLogo key={g.team} abbr={g.team} size={22} />
                    <span className="text-xs text-muted">{g.home ? 'vs' : '@'}</span>
                    {g.opp ? (
                      <>
                        <TeamLogo key={g.opp} abbr={g.opp} size={22} />
                        <span className="text-xs">{g.opp}</span>
                      </>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </span>
                </td>
                <td className={`num px-3 py-2.5 text-right font-bold ${g.fantasy >= avg ? 'text-up' : ''}`}>{dec(g.fantasy, 2)}</td>
                {cols.map(([k]) => (
                  <td key={k} className="num px-3 py-2.5 text-right">
                    {g[k]}
                  </td>
                ))}
                <td className="rounded-r-xl px-3 py-2.5 text-xs">
                  <span className={g.user_id === me ? 'font-semibold text-accent' : 'text-muted'}>{ownerLabel(g, me, names)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Wrap>
  )
}
