import PlayerLink from '@/components/PlayerLink'
import { useEffect, useState } from 'react'
import Shell from '@/components/Shell'
import { useAuth } from '@/store/auth'
import { useBids } from '@/store/bids'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { useMarket } from '@/store/games'
import { useConfirm } from '@/components/ConfirmDialog'
import { acceptConfirm } from '@/lib/confirmTexts'
import type { BidStatus } from '@/types'
import { hoops } from '@/lib/money'

const fmt = hoops
const act = 'link'
const row = 'flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-3 text-sm'

const STATUS: Record<BidStatus, string> = {
  open: 'Aberto',
  accepted: 'Aceito',
  rejected: 'Recusado',
  cancelled: 'Cancelado',
  expired: 'Expirado',
}

export default function Bids() {
  const me = useAuth((s) => s.session?.user.id)
  const { bids, respond, cancel } = useBids()
  const { profiles, wallets, load: loadRoster } = useRoster()
  const [ask, dialog] = useConfirm()
  const { players, load: loadPlayers } = usePlayers()
  const [actionError, setActionError] = useState<string | null>(null)
  const marketOpen = useMarket().open

  useEffect(() => {
    void loadRoster()
    void loadPlayers()
  }, [loadRoster, loadPlayers])

  const playerOf = (id: string) => players.find((p) => p.id === id)
  const nameOf = (id: string) => (id === me ? 'Você' : (profiles.find((p) => p.id === id)?.display_name ?? '—'))

  const received = bids.filter((b) => b.status === 'open' && b.owner_id === me)
  const sent = bids.filter((b) => b.status === 'open' && b.bidder_id === me)
  const history = bids.filter((b) => b.status !== 'open')

  return (
    <Shell>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="font-display text-5xl">Lances</h1>

        {actionError && (
          <p role="alert" className="mt-4 font-medium">
            {actionError}
          </p>
        )}

        <section className="mt-8">
          <h2 className="font-display text-3xl">Recebidos</h2>
          <ul className="mt-3 border-t border-line">
            {received.map((b) => {
              const p = playerOf(b.player_id)
              const diff = b.amount - (p?.price ?? 0)
              return (
                <li key={b.id} className={row}>
                  <span className="flex-1">
                    <strong>{nameOf(b.bidder_id)}</strong> oferece <strong>{fmt(b.amount)}</strong> por{' '}
                    {p ? <PlayerLink id={p.id} name={p.name} /> : 'jogador'}
                    <span className="block opacity-70">
                      Preço atual {fmt(p?.price ?? 0)}, {diff >= 0 ? '+' : ''}
                      {fmt(diff)} sobre o preço
                    </span>
                  </span>
                  <button
                    className={`${act} disabled:no-underline disabled:opacity-40`}
                    disabled={!marketOpen}
                    onClick={async () => {
                      const cash = wallets.find((w) => w.user_id === me)?.cash ?? 0
                      if (!(await ask(acceptConfirm(p, nameOf(b.bidder_id), b.amount, cash)))) return
                      setActionError(await respond(b.id, true))
                    }}
                  >
                    Aceitar
                  </button>
                  <button className={act} onClick={() => void respond(b.id, false).then(setActionError)}>
                    Recusar
                  </button>
                </li>
              )
            })}
          </ul>
          {received.length === 0 && <p className="mt-3 text-sm">Nenhum lance esperando resposta.</p>}
        </section>

        <section className="mt-10">
          <h2 className="font-display text-3xl">Enviados</h2>
          <ul className="mt-3 border-t border-line">
            {sent.map((b) => (
              <li key={b.id} className={row}>
                <span className="flex-1">
                  Você ofereceu <strong>{fmt(b.amount)}</strong> por <PlayerLink id={b.player_id} name={playerOf(b.player_id)?.name ?? 'jogador'} />{' '}
                  (dono: {nameOf(b.owner_id)})
                </span>
                <button className={act} onClick={() => void cancel(b.id).then(setActionError)}>
                  Cancelar
                </button>
              </li>
            ))}
          </ul>
          {sent.length === 0 && <p className="mt-3 text-sm">Nenhum lance aberto da sua parte.</p>}
        </section>

        <section className="mt-10">
          <h2 className="font-display text-3xl">Histórico</h2>
          <ul className="mt-3 border-t border-line">
            {history.map((b) => (
              <li key={b.id} className={row}>
                <span className="flex-1">
                  {nameOf(b.bidder_id)} → {nameOf(b.owner_id)}: <PlayerLink id={b.player_id} name={playerOf(b.player_id)?.name ?? 'jogador'} /> por{' '}
                  {fmt(b.amount)}
                </span>
                <span className="opacity-70">
                  {STATUS[b.status]}, {new Date(b.created_at).toLocaleDateString('pt-BR')}
                </span>
              </li>
            ))}
          </ul>
          {history.length === 0 && <p className="mt-3 text-sm">Ainda não há lances resolvidos.</p>}
        </section>
      </main>
      {dialog}
    </Shell>
  )
}
