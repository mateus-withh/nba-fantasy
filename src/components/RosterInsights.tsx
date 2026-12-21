import { Link } from 'react-router-dom'
import Delta from '@/components/Delta'
import PlayerPhoto from '@/components/PlayerPhoto'
import TeamLogo from '@/components/TeamLogo'
import { hoops } from '@/lib/money'
import { addDays, todayISO } from '@/lib/schedule'
import type { PlayerInsight } from '@/lib/rosterInsights'
import { SLOTS, SLOT_LABEL } from '@/lib/slots'
import type { Game, Round, SlotKey } from '@/types'

const dec = (n: number, d = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const day = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

interface Props {
  insights: Map<SlotKey, PlayerInsight>
  deltas: Map<string, number>
  round: Round | undefined
  hasCalendar: boolean
}

const opponent = (g: Game, team: string) => ({ home: g.home === team, opp: g.home === team ? g.away : g.home })

export default function RosterInsights({ insights, deltas, round, hasCalendar }: Props) {
  const list = SLOTS.map((s) => [s, insights.get(s)] as const).filter((x): x is [SlotKey, PlayerInsight] => !!x[1])
  if (list.length === 0) return null

  const today = todayISO()
  const totalGames = list.reduce((sum, [, i]) => sum + i.schedule.length, 0)
  const totalLeft = list.reduce((sum, [, i]) => sum + i.remaining.length, 0)
  const totalPoints = list.reduce((sum, [, i]) => sum + i.roundPoints, 0)
  const played = list.reduce((sum, [, i]) => sum + i.roundGames, 0)

  const days = round ? Array.from({ length: 7 }, (_, n) => addDays(round.starts_on, n)) : []

  const cards: [string, string, string?][] = [
    ['Pontos na rodada', dec(totalPoints, 2), `${played} ${played === 1 ? 'jogo lançado' : 'jogos lançados'}`],
    ['Jogos na rodada', hasCalendar ? String(totalGames) : '—', hasCalendar ? 'somando todo o elenco' : 'calendário não cadastrado'],
    ['Jogos restantes', hasCalendar ? String(totalLeft) : '—', hasCalendar ? 'de hoje até o fim da rodada' : undefined],
  ]

  return (
    <div className="mt-10 space-y-8 lg:mt-0 lg:space-y-5">
      <section>
        <h2 className="font-display text-2xl">
          Resumo {round ? `da rodada ${round.number}` : 'do elenco'}
        </h2>
        <dl className="mt-3 grid grid-cols-3 gap-3 lg:mt-2">
          {cards.map(([label, value, sub]) => (
            <div key={label} className="card p-4 lg:px-4 lg:py-2.5">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
              <dd className="num mt-1 text-2xl font-bold lg:mt-0 lg:text-xl">{value}</dd>
              {sub && <p className="mt-0.5 text-[11px] text-muted">{sub}</p>}
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="font-display text-2xl">Jogadores</h2>
        <div className="card mt-3 hidden overflow-x-auto sm:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[10px] uppercase tracking-[0.12em] text-muted">
                <th className="px-4 py-3">Jogador</th>
                <th className="px-3 py-3 text-right">Preço</th>
                <th className="px-3 py-3 text-right">Média</th>
                <th className="px-3 py-3 text-right">Última rodada</th>
                <th className="px-3 py-3 text-right">Na rodada</th>
                <th className="px-3 py-3 text-right">Jogos</th>
                <th className="px-4 py-3">Próximo jogo</th>
              </tr>
            </thead>
            <tbody>
              {list.map(([slot, i]) => {
                const n = i.next ? opponent(i.next, i.player.nba_team) : null
                return (
                  <tr key={slot} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <PlayerPhoto key={i.player.id} name={i.player.name} nbaId={i.player.nba_id} size={36} />
                        <div className="min-w-0">
                          <Link to={`/jogadores/${i.player.id}`} className="font-medium hover:underline">
                            {i.player.name}
                          </Link>
                          <p className="text-xs text-muted">
                            {SLOT_LABEL[slot]} · {i.player.nba_team}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="num whitespace-nowrap px-3 py-3 text-right">
                      {hoops(i.player.price)}
                      <div className="text-[11px]">
                        <Delta value={deltas.get(i.player.id)} />
                      </div>
                    </td>
                    <td className="num px-3 py-3 text-right">{i.avg === null ? '—' : dec(i.avg, 2)}</td>
                    <td className="num px-3 py-3 text-right">{i.lastRoundAvg === null ? '—' : dec(i.lastRoundAvg, 2)}</td>
                    <td className="num px-3 py-3 text-right">
                      {dec(i.roundPoints, 2)}
                      <div className="text-[11px] text-muted">
                        {i.roundGames} {i.roundGames === 1 ? 'jogo' : 'jogos'}
                      </div>
                    </td>
                    <td className="num px-3 py-3 text-right">
                      {hasCalendar ? i.schedule.length : '—'}
                      {hasCalendar && <div className="text-[11px] text-muted">restam {i.remaining.length}</div>}
                    </td>
                    <td className="px-4 py-3">
                      {n && i.next ? (
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <TeamLogo abbr={n.opp} size={20} />
                          <span>
                            <span className="text-muted">{n.home ? 'vs' : '@'}</span> {n.opp}
                            <span className="block text-[11px] text-muted">
                              {short(i.next.game_date)}
                              {i.next.tipoff ? ` · ${i.next.tipoff}` : ''}
                            </span>
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <ul className="mt-3 space-y-3 sm:hidden">
          {list.map(([slot, i]) => {
            const n = i.next ? opponent(i.next, i.player.nba_team) : null
            const cell = (label: string, value: string, sub?: string) => (
              <div key={label}>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</dt>
                <dd className="num mt-0.5 font-semibold">{value}</dd>
                {sub && <p className="text-[11px] text-muted">{sub}</p>}
              </div>
            )
            return (
              <li key={slot} className="card p-4">
                <div className="flex items-center gap-3">
                  <PlayerPhoto key={i.player.id} name={i.player.name} nbaId={i.player.nba_id} size={44} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/jogadores/${i.player.id}`} className="font-medium hover:underline">
                      {i.player.name}
                    </Link>
                    <p className="text-xs text-muted">
                      {SLOT_LABEL[slot]} · {i.player.nba_team}
                    </p>
                  </div>
                  <div className="num text-right text-sm">
                    {hoops(i.player.price)}
                    <div className="text-[11px]">
                      <Delta value={deltas.get(i.player.id)} />
                    </div>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-4 gap-2 border-t border-line pt-3 text-sm">
                  {cell('Média', i.avg === null ? '—' : dec(i.avg, 1))}
                  {cell('Últ. rod.', i.lastRoundAvg === null ? '—' : dec(i.lastRoundAvg, 1))}
                  {cell('Na rodada', dec(i.roundPoints, 1), `${i.roundGames} ${i.roundGames === 1 ? 'jogo' : 'jogos'}`)}
                  {cell('Jogos', hasCalendar ? String(i.schedule.length) : '—', hasCalendar ? `restam ${i.remaining.length}` : undefined)}
                </dl>
                {n && i.next && (
                  <p className="mt-3 flex items-center gap-2 text-xs text-muted">
                    <TeamLogo abbr={n.opp} size={18} />
                    Próximo: {n.home ? 'vs' : '@'} {n.opp} · {short(i.next.game_date)}
                    {i.next.tipoff ? ` · ${i.next.tipoff}` : ''}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
        <p className="mt-2 text-xs text-muted">
          Média e última rodada são os pontos fantasy por jogo. "Na rodada" soma só os jogos que começaram com o jogador no elenco.
        </p>
      </section>

      {round && (
        <section>
          <h2 className="font-display text-2xl">Jogos da rodada {round.number}</h2>
          {!hasCalendar ? (
            <p className="mt-3 text-sm text-muted">
              O calendário ainda não foi cadastrado. O admin importa em <Link to="/rodadas" className="link">Rodadas</Link>.
            </p>
          ) : (
            <ul className="card mt-3 divide-y divide-line">
              {days.map((d) => {
                const todays = list
                  .map(([slot, i]) => ({ slot, i, g: i.schedule.find((g) => g.game_date === d) }))
                  .filter((x): x is { slot: SlotKey; i: PlayerInsight; g: Game } => !!x.g)
                const isToday = d === today
                return (
                  <li
                    key={d}
                    className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center ${d < today ? 'opacity-60' : ''} ${
                      isToday ? 'bg-raised/60' : ''
                    }`}
                  >
                    <span className="w-28 shrink-0 text-xs font-semibold capitalize tracking-wide text-muted">
                      {day(d)}
                      {isToday && <span className="ml-2 rounded-full bg-fg px-1.5 text-[9px] text-bg">HOJE</span>}
                    </span>
                    {todays.length === 0 ? (
                      <span className="text-sm text-muted">Ninguém joga</span>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {todays.map(({ slot, i, g }) => {
                          const o = opponent(g, i.player.nba_team)
                          return (
                            <Link
                              key={slot}
                              to={`/jogadores/${i.player.id}`}
                              className="flex items-center gap-2 rounded-full bg-raised py-1 pl-1 pr-3 text-xs hover:bg-surface"
                            >
                              <PlayerPhoto key={i.player.id} name={i.player.name} nbaId={i.player.nba_id} size={24} />
                              <span className="font-medium">{i.player.name.split(' ').slice(-1)[0]}</span>
                              <span className="text-muted">
                                {o.home ? 'vs' : '@'} {o.opp}
                                {g.tipoff ? ` · ${g.tipoff}` : ''}
                              </span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
