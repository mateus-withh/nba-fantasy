import { useState } from 'react'
import { useGames } from '@/store/games'
import { useConfirm } from '@/components/ConfirmDialog'
import { bidConfirm } from '@/lib/confirmTexts'
import { feeOf } from '@/lib/economy'
import type { FormEvent } from 'react'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { useRoster } from '@/store/roster'
import { SLOT_LABEL, posLabel, positionsOf } from '@/lib/slots'
import { hoops } from '@/lib/money'
import type { Player, SlotKey } from '@/types'

interface Props {
  player: Player
  onDone: () => void
}

const fmt = hoops
const field = 'input mt-1'

export default function BidForm({ player, onDone }: Props) {
  const me = useAuth((s) => s.session?.user.id)
  const { slots, wallets, profiles } = useRoster()
  const { bids, placeBid } = useBids()

  const taken = new Set<SlotKey>([
    ...slots.filter((s) => s.user_id === me).map((s) => s.slot),
    ...bids.filter((b) => b.bidder_id === me && b.status === 'open').map((b) => b.slot),
  ])
  const cash = wallets.find((w) => w.user_id === me)?.cash ?? 0
  const eco = useGames((s) => s.eco)
  const [ask, dialog] = useConfirm()
  const options = ([...positionsOf(player), 'SIXTH'] as SlotKey[]).filter((s) => !taken.has(s))

  const [amount, setAmount] = useState(player.price)
  const [slot, setSlot] = useState<SlotKey | ''>(options[0] ?? '')
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!slot) return setError('Você não tem vaga livre para esse jogador.')
    if (!Number.isInteger(amount) || amount < player.price) {
      return setError(`O lance precisa ser igual ou maior que o preço atual (${fmt(player.price)}).`)
    }
    if (amount + feeOf(amount, eco) > cash) return setError('Seu caixa não cobre o lance mais a taxa.')
    const ownerId = slots.find((s) => s.player_id === player.id)?.user_id
    const ownerName = profiles.find((p) => p.id === ownerId)?.display_name ?? 'outro jogador'
    if (!(await ask(bidConfirm(player, slot, amount, cash, eco, ownerName)))) return
    const err = await placeBid(player.id, amount, slot)
    if (err) return setError(err)
    onDone()
  }

  return (
    <form onSubmit={submit} className="mt-8 card p-4">
      <h2 className="font-semibold">
        Lance por {player.name} ({player.nba_team}, {posLabel(player)}), preço atual {fmt(player.price)}
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm">
          Valor do lance (Hoops)
          <input
            type="number"
            className={field}
            min={player.price}
            step={100}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
        <label className="text-sm">
          Vaga que vai receber o jogador
          <select className={field} value={slot} onChange={(e) => setSlot(e.target.value as SlotKey)}>
            {options.map((s) => (
              <option key={s} value={s}>
                {SLOT_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-muted sm:col-span-3">
          Taxa de compra de {eco.buy_fee_pct.toLocaleString('pt-BR')}%: {fmt(feeOf(amount || 0, eco))}. O lance e a taxa ficam reservados no seu caixa e voltam se o lance for recusado ou cancelado.
        </p>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={options.length === 0}
            className="btn"
          >
            Enviar lance
          </button>
          <button type="button" onClick={onDone} className="px-2 py-2 link">
            Cancelar
          </button>
        </div>
      </div>
      <p className="mt-3 text-sm">O valor e a taxa ficam reservados no seu caixa até o dono responder ou você cancelar.</p>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium">
          {error}
        </p>
      )}
      {dialog}
    </form>
  )
}
