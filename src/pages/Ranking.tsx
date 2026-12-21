import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import { hoops } from '@/lib/money'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'

const pts = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function Ranking() {
  const me = useAuth((s) => s.session?.user.id)
  const { rounds, allScores, load, loadAllScores } = useRounds()
  const { profiles, wallets, slots, load: loadRoster } = useRoster()
  const { players, load: loadPlayers } = usePlayers()
  const bids = useBids((s) => s.bids)

  useEffect(() => {
    void load()
    void loadAllScores()
    void loadRoster()
    void loadPlayers()
  }, [load, loadAllScores, loadRoster, loadPlayers])

  const closed = rounds.filter((r) => r.status === 'closed').sort((a, b) => b.number - a.number)
  const points = (uid: string, rid: string) =>
    allScores.filter((s) => s.user_id === uid && s.round_id === rid).reduce((sum, s) => sum + s.fantasy, 0)

  const board = profiles
    .map((p) => {
      const total = allScores.filter((s) => s.user_id === p.id).reduce((sum, s) => sum + s.fantasy, 0)
      const wins = closed.filter((r) => {
        const mine = points(p.id, r.id)
        return mine > 0 && mine === Math.max(...profiles.map((q) => points(q.id, r.id)))
      }).length
      const cash = wallets.find((w) => w.user_id === p.id)?.cash ?? 0
      const reserved = bids
        .filter((b) => b.status === 'open' && b.bidder_id === p.id)
        .reduce((sum, b) => sum + b.amount + (b.fee ?? 0), 0)
      const worth = slots
        .filter((s) => s.user_id === p.id)
        .reduce((sum, s) => sum + (players.find((pl) => pl.id === s.player_id)?.price ?? 0), 0)
      return { p, total, wins, avg: closed.length ? total / closed.length : 0, wealth: cash + reserved + worth }
    })
    .sort((a, b) => b.total - a.total)

  const gap = board.length > 1 ? board[0].total - board[1].total : 0

  return (
    <Shell>
      <main className="fit mx-auto max-w-5xl px-5 py-8">
        <h1 className="font-display text-4xl">Ranking</h1>
        <p className="mt-1 text-sm text-muted">
          Pontos fantasy acumulados em {closed.length} {closed.length === 1 ? 'rodada fechada' : 'rodadas fechadas'}.
        </p>

        {closed.length === 0 ? (
          <p className="card mt-6 p-6 text-sm text-muted">O ranking aparece quando a primeira rodada for fechada.</p>
        ) : (
          <>
            <p className="mt-4 font-medium">
              {gap > 0 ? `${board[0].p.display_name} lidera por ${pts(gap)} pontos.` : 'Empate na liderança.'}
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {board.map((b, i) => (
                <section key={b.p.id} className={`card p-5 ${i === 0 && gap > 0 ? 'border-accent/60' : ''}`}>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-2xl">
                      {b.p.display_name}
                      {b.p.id === me && <span className="ml-2 text-sm font-normal text-muted">você</span>}
                    </h2>
                    <span
                      className={`num grid h-9 min-w-9 place-items-center rounded-full px-2 text-sm font-bold ${i === 0 && gap > 0 ? 'bg-fg text-bg' : 'bg-raised'}`}
                    >
                      {i === 0 && gap > 0 ? 'Líder' : `${i + 1}º`}
                    </span>
                  </div>
                  <p className="font-display num mt-3 text-5xl">{pts(b.total)}</p>
                  <p className="text-sm text-muted">pontos acumulados</p>
                  <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                    {(
                      [
                        ['Média/rodada', pts(b.avg)],
                        ['Vitórias', String(b.wins)],
                        ['Patrimônio', hoops(b.wealth)],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label} className="rounded-lg bg-fg/10 px-3 py-2">
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</dt>
                        <dd className="num font-bold">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>

            <h2 className="font-display mt-8 text-2xl">Rodada a rodada</h2>
            <div className="card fit-scroll mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className="px-4 py-3">Rodada</th>
                    {board.map((b) => (
                      <th key={b.p.id} className="px-4 py-3 text-right">
                        {b.p.display_name}
                      </th>
                    ))}
                    <th className="px-4 py-3">Vencedor</th>
                  </tr>
                </thead>
                <tbody>
                  {closed.map((r) => {
                    const best = Math.max(...board.map((b) => points(b.p.id, r.id)))
                    return (
                      <tr key={r.id} className="border-b border-line last:border-0 hover:bg-raised/60">
                        <td className="px-4 py-3">
                          <Link to={`/rodadas/${r.id}`} className="link">
                            Rodada {r.number}
                          </Link>
                        </td>
                        {board.map((b) => (
                          <td key={b.p.id} className="num px-4 py-3 text-right">
                            {pts(points(b.p.id, r.id))}
                          </td>
                        ))}
                        <td className="px-4 py-3">
                          {best > 0
                            ? board
                                .filter((b) => points(b.p.id, r.id) === best)
                                .map((b) => b.p.display_name)
                                .join(' e ')
                            : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </Shell>
  )
}
