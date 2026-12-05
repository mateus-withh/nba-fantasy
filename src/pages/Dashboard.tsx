import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import Delta from '@/components/Delta'
import { fmtDateTime } from '@/pages/Rounds'
import { hoops } from '@/lib/money'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { usePlayers } from '@/store/players'
import { usePrices } from '@/store/prices'
import { useRoster } from '@/store/roster'
import { isMarketOpen, useRounds } from '@/store/rounds'

const pts = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Side({ name, you, total, wealth, right }: { name: string; you: boolean; total: number; wealth: number; right?: boolean }) {
  return (
    <div className={right ? 'text-right' : ''}>
      <p className="font-semibold">
        {name}
        {you && <span className="ml-2 text-sm font-normal text-muted">você</span>}
      </p>
      <p className="font-display num mt-1 text-5xl sm:text-7xl">{pts(total)}</p>
      <p className="mt-1 text-sm text-muted">Patrimônio de {hoops(wealth)}</p>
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
  const { rounds, allScores, loadAllScores } = useRounds()

  useEffect(() => {
    void loadPlayers()
    void loadAllScores()
  }, [loadPlayers, loadAllScores])

  const marketOpen = isMarketOpen(rounds)
  const current = [...rounds].reverse().find((r) => r.status !== 'closed')
  const status = !current
    ? 'Nenhuma rodada em aberto. O mercado está aberto.'
    : marketOpen
      ? `Rodada ${current.number}: o mercado fecha em ${fmtDateTime(current.lock_at)}.`
      : `Rodada ${current.number} em andamento. O mercado reabre quando ela fechar.`

  const wealth = (uid: string) => {
    const cash = wallets.find((w) => w.user_id === uid)?.cash ?? 0
    const reserved = bids
      .filter((b) => b.status === 'open' && b.bidder_id === uid)
      .reduce((sum, b) => sum + b.amount, 0)
    const worth = slots
      .filter((s) => s.user_id === uid)
      .reduce((sum, s) => sum + (players.find((p) => p.id === s.player_id)?.price ?? 0), 0)
    return cash + reserved + worth
  }

  const sides = [...profiles]
    .sort((a, b) => Number(b.id === me) - Number(a.id === me))
    .map((p) => ({
      p,
      total: allScores.filter((s) => s.user_id === p.id).reduce((sum, s) => sum + s.fantasy, 0),
      wealth: wealth(p.id),
    }))

  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.display_name ?? '—'
  const playerName = (id: string) => players.find((p) => p.id === id)?.name ?? 'um jogador'
  const incoming = bids.filter((b) => b.status === 'open' && b.owner_id === me)
  const lastRound = changes[0]?.round_id
  const rises = changes
    .filter((c) => c.round_id === lastRound)
    .sort((a, b) => b.new_price - b.old_price - (a.new_price - a.old_price))
    .slice(0, 4)

  return (
    <Shell>
      <main className="mx-auto max-w-5xl px-5 py-8">
        {!profile && (
          <p role="alert" className="mb-4">
            Sua conta ainda não tem perfil. Rode o arquivo supabase/schema.sql no SQL Editor e entre de novo.
          </p>
        )}

        <p className="text-muted">{status}</p>

        <section aria-label="Placar" className="card mt-4 grid grid-cols-[1fr_auto_1fr] items-end gap-3 px-6 py-7">
          {sides[0] ? (
            <Side name={sides[0].p.display_name} you={sides[0].p.id === me} total={sides[0].total} wealth={sides[0].wealth} />
          ) : (
            <div />
          )}
          <span aria-hidden className="font-display pb-3 text-3xl text-muted">
            x
          </span>
          {sides[1] ? (
            <Side name={sides[1].p.display_name} you={sides[1].p.id === me} total={sides[1].total} wealth={sides[1].wealth} right />
          ) : (
            <div />
          )}
        </section>

        <div className="mt-10 grid gap-10 md:grid-cols-2">
          <section>
            <h2 className="font-display text-2xl">Lances esperando resposta</h2>
            <ul className="mt-3 border-t border-line">
              {incoming.map((b) => (
                <li key={b.id} className="border-b border-line">
                  <Link to="/lances" className="block py-3 hover:bg-raised">
                    {nameOf(b.bidder_id)} oferece <strong>{hoops(b.amount)}</strong> por {playerName(b.player_id)}
                  </Link>
                </li>
              ))}
            </ul>
            {incoming.length === 0 && <p className="mt-3 text-sm text-muted">Nenhum lance esperando.</p>}
          </section>

          <section>
            <h2 className="font-display text-2xl">Maiores altas da última rodada</h2>
            <ul className="mt-3 border-t border-line">
              {rises.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 border-b border-line py-3">
                  <Link to={`/jogadores/${c.player_id}`} className="hover:underline">
                    {playerName(c.player_id)}
                  </Link>
                  <span className="num text-sm">
                    <Delta value={c.new_price - c.old_price} />
                  </span>
                </li>
              ))}
            </ul>
            {rises.length === 0 && (
              <p className="mt-3 text-sm text-muted">As valorizações aparecem depois que a primeira rodada for fechada.</p>
            )}
          </section>
        </div>
      </main>
    </Shell>
  )
}
