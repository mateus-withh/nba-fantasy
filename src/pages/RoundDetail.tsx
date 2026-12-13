import BackLink from '@/components/BackLink'
import PlayerLink from '@/components/PlayerLink'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import Shell from '@/components/Shell'
import StatsImport from '@/components/StatsImport'
import StatForm from '@/components/StatForm'
import { fmtDate } from '@/pages/Rounds'
import { useAuth } from '@/store/auth'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { roundStatus, useRounds } from '@/store/rounds'
import { usePrices } from '@/store/prices'
import Delta from '@/components/Delta'
import { SLOTS, SLOT_LABEL } from '@/lib/slots'
import type { SlotKey } from '@/types'
import { hoops } from '@/lib/money'
import { addDays } from '@/lib/schedule'
import { incomeOf } from '@/lib/economy'
import { useGames } from '@/store/games'

const pts = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function RoundDetail() {
  const { id = '' } = useParams()
  const isAdmin = useAuth((s) => s.profile?.role === 'admin')
  const { rounds, stats, scores, owners, load, loadRound, closeRound, recalc, deleteDay } = useRounds()
  const { players, load: loadPlayers } = usePlayers()
  const { profiles, load: loadRoster } = useRoster()
  const eco = useGames((s) => s.eco)
  const changes = usePrices((s) => s.changes).filter((c) => c.round_id === id)
  const [actionMsg, setActionMsg] = useState<string | null>(null)

  useEffect(() => {
    void load()
    void loadRound(id)
    void loadPlayers()
    void loadRoster()
  }, [id, load, loadRound, loadPlayers, loadRoster])

  const round = rounds.find((r) => r.id === id)
  if (!round) return <Shell><p className="p-8">Carregando rodada…</p></Shell>

  const playerOf = (pid: string) => players.find((p) => p.id === pid)
  const closed = round.status === 'closed'

  // Rodada fechada: pontuação registrada. Em andamento: parcial calculada pelos jogos já lançados.
  const live = new Map<string, { user_id: string; slot: SlotKey; player_id: string; fantasy: number; games: number }>()
  for (const o of owners) {
    if (!o.user_id || !o.slot) continue
    const key = `${o.user_id}|${o.slot}|${o.player_id}`
    const cur = live.get(key) ?? { user_id: o.user_id, slot: o.slot, player_id: o.player_id, fantasy: 0, games: 0 }
    cur.fantasy += o.fantasy
    cur.games += 1
    live.set(key, cur)
  }
  const rows = closed ? scores : [...live.values()]
  const scored = profiles.filter((p) => rows.some((s) => s.user_id === p.id))
  const days = [...new Set(owners.map((o) => o.game_date))].sort()
  const sortedStats = [...stats].sort((a, b) => b.fantasy - a.fantasy)

  async function onClose() {
    if (!window.confirm('Fechar a rodada? A pontuação dos elencos será registrada.')) return
    setActionMsg(await closeRound(id))
  }

  return (
    <Shell>
      <main className="mx-auto max-w-4xl px-6 py-10">
        <BackLink fallback="/rodadas" label="Rodadas" />
        <h1 className="mt-3 font-display text-5xl">Rodada {round.number}</h1>
        <p className="mt-2">
          Semana de {fmtDate(round.starts_on)} a {fmtDate(addDays(round.starts_on, 6))}, {roundStatus(round)}
        </p>

        {actionMsg && (
          <p role="alert" className="mt-4 font-medium">
            {actionMsg}
          </p>
        )}

        <section className="mt-8">
          <h2 className="font-display text-3xl">{closed ? 'Pontuação' : 'Pontuação parcial'}</h2>
          <p className="mt-1 text-sm text-muted">
            Cada jogo vale para quem era dono do jogador na hora em que ele começou.
          </p>
          {scored.length === 0 ? (
            <p className="mt-3 text-sm">
              {closed ? 'Ninguém pontuou nessa rodada.' : 'Ninguém pontuou ainda. Os pontos aparecem conforme os jogos são lançados.'}
            </p>
          ) : (
            <div className="mt-4 grid gap-10 md:grid-cols-2">
              {scored.map((u) => {
                const mine = rows
                  .filter((s) => s.user_id === u.id)
                  .sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || b.fantasy - a.fantasy)
                const total = mine.reduce((sum, s) => sum + s.fantasy, 0)
                return (
                  <div key={u.id}>
                    <h3 className="font-semibold">
                      {u.display_name}, {pts(total)} pts
                    </h3>
                    {!closed && (
                      <p className="mt-0.5 text-xs text-muted">Rendimento estimado ao fechar: {hoops(incomeOf(total, eco))}</p>
                    )}
                    <ul className="mt-2 border-t border-line">
                      {mine.map((s) => (
                        <li key={`${s.slot}|${s.player_id}`} className="flex gap-4 border-b border-line py-2 text-sm">
                          <span className="w-28 shrink-0 font-semibold">{SLOT_LABEL[s.slot]}</span>
                          <span className="flex-1">
                            <PlayerLink id={s.player_id} name={playerOf(s.player_id)?.name ?? 'Jogador'} />
                            <span className="ml-2 opacity-70">
                              {s.games} {s.games === 1 ? 'jogo' : 'jogos'}
                            </span>
                          </span>
                          <span className="num">{pts(s.fantasy)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {isAdmin && (
          <section className="mt-10 space-y-6 card p-4">
            <div className="flex flex-wrap items-center gap-4">
              <h2 className="font-semibold">Ferramentas do admin</h2>
              {!closed && (
                <button onClick={() => void onClose()} className="btn">
                  Fechar rodada
                </button>
              )}
              {closed && (
                <button
                  onClick={async () => setActionMsg(await recalc(id))}
                  className="btn"
                >
                  Recalcular pontos
                </button>
              )}
            </div>
            <details>
              <summary className="cursor-pointer font-semibold">Importar os jogos de um dia</summary>
              <StatsImport roundId={id} />
            </details>
            <details>
              <summary className="cursor-pointer font-semibold">Lançar ou corrigir um jogo</summary>
              <StatForm roundId={id} />
            </details>
            {days.length > 0 && (
              <details>
                <summary className="cursor-pointer font-semibold">Dias lançados</summary>
                <ul className="mt-3 text-sm">
                  {days.map((d) => {
                    const n = owners.filter((o) => o.game_date === d).length
                    return (
                      <li key={d} className="flex items-center gap-4 border-b border-line py-2">
                        <span className="w-24 font-semibold">{fmtDate(d)}</span>
                        <span className="flex-1">{n} {n === 1 ? 'jogo' : 'jogos'}</span>
                        <button
                          className="btn-ghost btn-sm"
                          onClick={async () => {
                            if (!window.confirm(`Apagar os ${n} jogos de ${fmtDate(d)}?`)) return
                            setActionMsg(await deleteDay(id, d))
                          }}
                        >
                          Apagar dia
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {closed && <p className="mt-2 text-sm">Depois de apagar ou corrigir jogos, use "Recalcular pontos".</p>}
              </details>
            )}
          </section>
        )}

        {changes.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-3xl">Valorização da rodada</h2>
            <ul className="mt-3 border-t border-line">
              {[...changes]
                .sort((a, b) => b.new_price - b.old_price - (a.new_price - a.old_price))
                .map((c) => (
                  <li key={c.id} className="flex gap-4 border-b border-line py-2 text-sm num">
                    <span className="flex-1">
                      <PlayerLink id={c.player_id} name={playerOf(c.player_id)?.name ?? 'Jogador'} />
                    </span>
                    <span>
                      {c.old_price.toLocaleString('pt-BR')} → {hoops(c.new_price)}
                    </span>
                    <span className="w-36 text-right">
                      <Delta value={c.new_price - c.old_price} />
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        )}

        <section className="mt-10">
          <h2 className="font-display text-3xl">Estatísticas da semana</h2>
          <p className="mt-1 text-sm text-muted">Totais de todos os jogadores, com ou sem dono.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="py-2 pr-4 font-semibold">Jogador</th>
                  {['J', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'TOV', 'Fantasy'].map((h) => (
                    <th key={h} className="py-2 pr-3 text-right font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedStats.map((s) => (
                  <tr key={s.player_id} className="border-b border-line num">
                    <td className="py-2 pr-4">
                      <PlayerLink id={s.player_id} name={playerOf(s.player_id)?.name ?? 'Jogador'} />{' '}
                      <span className="opacity-70">{playerOf(s.player_id)?.nba_team}</span>
                    </td>
                    <td className="py-2 pr-3 text-right">{s.games}</td>
                    <td className="py-2 pr-3 text-right">{s.points}</td>
                    <td className="py-2 pr-3 text-right">{s.rebounds}</td>
                    <td className="py-2 pr-3 text-right">{s.assists}</td>
                    <td className="py-2 pr-3 text-right">{s.steals}</td>
                    <td className="py-2 pr-3 text-right">{s.blocks}</td>
                    <td className="py-2 pr-3 text-right">{s.turnovers}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{pts(s.fantasy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {stats.length === 0 && <p className="py-4 text-sm">Nenhuma estatística lançada ainda.</p>}
          </div>
        </section>
      </main>
    </Shell>
  )
}
