import { Link } from 'react-router-dom'
import Delta from '@/components/Delta'
import { SLOTS, SLOT_LABEL } from '@/lib/slots'
import { useRoster } from '@/store/roster'
import { usePlayers } from '@/store/players'
import { useBids } from '@/store/bids'
import { isMarketOpen, useRounds } from '@/store/rounds'
import { lastDeltas, usePrices } from '@/store/prices'
import type { SlotKey } from '@/types'

interface Props {
  userId: string
  title: string
  editable?: boolean
  onError?: (message: string | null) => void
}

const fmt = (n: number) => n.toLocaleString('pt-BR')

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="num text-base font-bold">{fmt(value)}</dd>
    </div>
  )
}

export default function RosterView({ userId, title, editable, onError }: Props) {
  const { slots, wallets, sell } = useRoster()
  const players = usePlayers((s) => s.players)
  const bids = useBids((s) => s.bids)
  const marketOpen = useRounds((s) => isMarketOpen(s.rounds))
  const deltas = lastDeltas(usePrices((s) => s.changes))

  const byId = new Map(players.map((p) => [p.id, p]))
  const mine = new Map(slots.filter((s) => s.user_id === userId).map((s) => [s.slot, s.player_id]))
  const cash = wallets.find((w) => w.user_id === userId)?.cash ?? 0
  const worth = [...mine.values()].reduce((sum, id) => sum + (byId.get(id)?.price ?? 0), 0)
  const reserved = bids
    .filter((b) => b.status === 'open' && b.bidder_id === userId)
    .reduce((sum, b) => sum + b.amount, 0)

  async function doSell(slot: SlotKey) {
    onError?.(await sell(slot))
  }

  return (
    <section className="card p-5">
      <h2 className="font-display text-2xl">{title}</h2>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
        <Stat label="Caixa" value={cash} />
        <Stat label="Reservado em lances" value={reserved} />
        <Stat label="Elenco" value={worth} />
        <Stat label="Patrimônio" value={cash + reserved + worth} />
      </dl>

      <ul className="mt-5 space-y-2">
        {SLOTS.map((slot) => {
          const player = byId.get(mine.get(slot) ?? '')
          return (
            <li
              key={slot}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                player ? 'border-line bg-bg/40' : 'border-dashed border-line text-muted'
              }`}
            >
              <span className="num grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raised text-xs font-bold">
                {slot === 'SIXTH' ? '6º' : slot}
              </span>
              {player ? (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{player.name}</div>
                    <div className="text-xs text-muted">
                      {SLOT_LABEL[slot]} · {player.nba_team}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-sm">{fmt(player.price)}</div>
                    <div className="num text-xs">
                      <Delta value={deltas.get(player.id)} />
                    </div>
                  </div>
                  {editable && (
                    <button
                      className="btn-ghost btn-sm"
                      disabled={!marketOpen}
                      onClick={() => void doSell(slot)}
                    >
                      Vender
                    </button>
                  )}
                </>
              ) : (
                <div className="flex-1 text-sm">
                  {SLOT_LABEL[slot]} · vaga livre
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {editable && (
        <p className="mt-4 text-sm">
          <Link to="/jogadores" className="link">
            Ir ao mercado
          </Link>
        </p>
      )}
    </section>
  )
}
