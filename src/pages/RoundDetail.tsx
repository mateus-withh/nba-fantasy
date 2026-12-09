import BackLink from '@/components/BackLink'
import PlayerLink from '@/components/PlayerLink'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import Shell from '@/components/Shell'
import StatsImport from '@/components/StatsImport'
import StatForm from '@/components/StatForm'
import { fmtDate, fmtDateTime } from '@/pages/Rounds'
import { useAuth } from '@/store/auth'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { roundStatus, useRounds } from '@/store/rounds'
import { usePrices } from '@/store/prices'
import Delta from '@/components/Delta'
import { SLOTS, SLOT_LABEL } from '@/lib/slots'
import { hoops } from '@/lib/money'

const pts = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function RoundDetail() {
  const { id = '' } = useParams()
  const isAdmin = useAuth((s) => s.profile?.role === 'admin')
  const { rounds, stats, scores, load, loadRound, closeRound, recalc } = useRounds()
  const { players, load: loadPlayers } = usePlayers()
  const { profiles, load: loadRoster } = useRoster()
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
  const locked = new Date(round.lock_at).getTime() <= Date.now()
  const closed = round.status === 'closed'
  const scored = profiles.filter((p) => scores.some((s) => s.user_id === p.id))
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
          Semana de {fmtDate(round.starts_on)}, trava {fmtDateTime(round.lock_at)}, {roundStatus(round)}
        </p>

        {actionMsg && (
          <p role="alert" className="mt-4 font-medium">
            {actionMsg}
          </p>
        )}

        <section className="mt-8">
          <h2 className="font-display text-3xl">Pontuação</h2>
          {scored.length === 0 ? (
            <p className="mt-3 text-sm">
              {closed ? 'Nenhum jogador escalado nessa rodada.' : 'A pontuação aparece quando a rodada for fechada.'}
            </p>
          ) : (
            <div className="mt-4 grid gap-10 md:grid-cols-2">
              {scored.map((u) => {
                const mine = scores.filter((s) => s.user_id === u.id)
                const total = mine.reduce((sum, s) => sum + s.fantasy, 0)
                return (
                  <div key={u.id}>
                    <h3 className="font-semibold">
                      {u.display_name}, {pts(total)} pts
                    </h3>
                    <ul className="mt-2 border-t border-line">
                      {SLOTS.map((slot) => {
                        const s = mine.find((m) => m.slot === slot)
                        if (!s) return null
                        return (
                          <li key={slot} className="flex gap-4 border-b border-line py-2 text-sm">
                            <span className="w-28 shrink-0 font-semibold">{SLOT_LABEL[slot]}</span>
                            <span className="flex-1">
                              <PlayerLink id={s.player_id} name={playerOf(s.player_id)?.name ?? 'Jogador'} />
                            </span>
                            <span className="num">{pts(s.fantasy)}</span>
                          </li>
                        )
                      })}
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
                <button
                  onClick={() => void onClose()}
                  disabled={!locked}
                  className="btn"
                >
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
              {!closed && !locked && <span className="text-sm">Dá para fechar depois do travamento.</span>}
            </div>
            <details>
              <summary className="cursor-pointer font-semibold">Importar estatísticas em lote</summary>
              <StatsImport roundId={id} />
            </details>
            <details>
              <summary className="cursor-pointer font-semibold">Lançar ou corrigir um jogador</summary>
              <StatForm roundId={id} />
            </details>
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
