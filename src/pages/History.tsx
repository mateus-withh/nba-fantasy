import PlayerLink from '@/components/PlayerLink'
import { useEffect, useState } from 'react'
import Shell from '@/components/Shell'
import { hoops } from '@/lib/money'
import { useAuth } from '@/store/auth'
import { useHistory } from '@/store/history'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import type { TransactionRow } from '@/types'

const LABEL: Record<TransactionRow['type'], string> = {
  buy: 'Comprou',
  sell: 'Vendeu',
  bid_buy: 'Comprou por lance',
  bid_sell: 'Vendeu por lance',
  income: 'Recebeu o rendimento da rodada',
  fee: 'Pagou a taxa de compra de',
}
// Entradas de caixa: venda e rendimento. O resto (compra e taxa) sai do caixa.
const isIn = (t: TransactionRow) => t.type === 'sell' || t.type === 'bid_sell' || t.type === 'income'

export default function History() {
  const me = useAuth((s) => s.session?.user.id)
  const { transactions, load } = useHistory()
  const { players, load: loadPlayers } = usePlayers()
  const { profiles, load: loadRoster } = useRoster()
  const [mineOnly, setMineOnly] = useState(false)

  useEffect(() => {
    void load()
    void loadPlayers()
    void loadRoster()
    void useRounds.getState().load()
  }, [load, loadPlayers, loadRoster])

  const mine = transactions.filter((t) => t.user_id === me)
  const sum = (types: TransactionRow['type'][]) =>
    mine.filter((t) => types.includes(t.type)).reduce((a, t) => a + t.amount, 0)
  const bought = sum(['buy', 'bid_buy'])
  const sold = sum(['sell', 'bid_sell'])
  const earned = sum(['income'])
  const fees = sum(['fee'])
  const balance = sold + earned - bought - fees
  const rounds = useRounds((s) => s.rounds)
  const list = mineOnly ? mine : transactions
  const nameOf = (id: string) => (id === me ? 'Você' : (profiles.find((p) => p.id === id)?.display_name ?? '—'))

  return (
    <Shell>
      <main className="mx-auto max-w-3xl px-5 py-8">
        <h1 className="font-display text-4xl">Histórico</h1>
        <p className="mt-1 text-sm text-muted">Compras, vendas, taxas e rendimentos das rodadas dos dois jogadores.</p>

        <dl className="card mt-6 grid grid-cols-2 gap-4 p-5 sm:grid-cols-5">
          <div>
            <dt className="text-xs text-muted">Você comprou</dt>
            <dd className="num font-bold">{hoops(bought)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Você vendeu</dt>
            <dd className="num font-bold">{hoops(sold)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Rendimentos</dt>
            <dd className="num font-bold text-up">{hoops(earned)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Taxas pagas</dt>
            <dd className="num font-bold">{hoops(fees)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Saldo</dt>
            <dd className={`num font-bold ${balance >= 0 ? 'text-up' : 'text-down'}`}>{hoops(balance)}</dd>
          </div>
        </dl>

        <div className="mt-6 flex gap-2">
          <button className="chip" aria-pressed={!mineOnly} onClick={() => setMineOnly(false)}>
            Todas
          </button>
          <button className="chip" aria-pressed={mineOnly} onClick={() => setMineOnly(true)}>
            Só as minhas
          </button>
        </div>

        <ul className="card mt-4 divide-y divide-line">
          {list.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p>
                  <span className={t.user_id === me ? 'font-medium text-accent' : 'font-medium'}>{nameOf(t.user_id)}</span>{' '}
                  {LABEL[t.type].toLowerCase()}{' '}
                  {t.type === 'income' ? (
                    <span>{rounds.find((r) => r.id === t.round_id)?.number ?? ''}</span>
                  ) : t.player_id ? (
                    <PlayerLink id={t.player_id} name={players.find((p) => p.id === t.player_id)?.name ?? 'um jogador'} />
                  ) : null}
                </p>
                <p className="text-xs text-muted">
                  {new Date(t.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                </p>
              </div>
              <span className={`num shrink-0 ${isIn(t) ? 'text-up' : ''}`}>
                {isIn(t) ? '+' : '-'}
                {hoops(t.amount)}
              </span>
            </li>
          ))}
        </ul>
        {list.length === 0 && <p className="mt-4 text-sm text-muted">Nenhuma movimentação ainda.</p>}
      </main>
    </Shell>
  )
}
