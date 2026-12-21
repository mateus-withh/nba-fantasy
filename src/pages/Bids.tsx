import PlayerLink from '@/components/PlayerLink'
import PlayerPhoto from '@/components/PlayerPhoto'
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
const row = 'flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-sm'
const CHIP: Record<BidStatus, string> = {
  open: 'bg-fg/15',
  accepted: 'bg-up/20 text-up',
  rejected: 'bg-down/20 text-down',
  cancelled: 'bg-fg/15 text-muted',
  expired: 'bg-fg/15 text-muted',
}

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
      <main className="fit mx-auto max-w-6xl px-5 py-8">
        <h1 className="font-display text-4xl">Lances</h1>
        <p className="mt-1 text-sm text-muted">Propostas por jogadores que já têm dono. O valor fica reservado até o lance ser respondido.</p>

        {actionError && (
          <p role="alert" className="mt-4 font-medium">
            {actionError}
          </p>
        )}

        <div className="mt-6 grid gap-x-8 lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:overflow-hidden">
        <div className="min-h-0 lg:overflow-y-auto lg:pr-1">
        <section>
          <h2 className="font-display text-2xl">Recebidos</h2>
          <ul className="card mt-3 divide-y divide-line">
            {received.map((b) => {
              const p = playerOf(b.player_id)
              const diff = b.amount - (p?.price ?? 0)
              return (
                <li key={b.id} className={row}>
                  {p && <PlayerPhoto key={p.id} name={p.name} nbaId={p.nba_id} size={44} />}
                  <span className="min-w-0 flex-1">
                    <strong>{nameOf(b.bidder_id)}</strong> oferece <strong>{fmt(b.amount)}</strong> por{' '}
                    {p ? <PlayerLink id={p.id} name={p.name} /> : 'jogador'}
                    <span className="block text-xs text-muted">
                      Preço atual {fmt(p?.price ?? 0)}, {diff >= 0 ? '+' : ''}
                      {fmt(diff)} sobre o preço
                    </span>
                  </span>
                  <button
                    className="btn btn-sm disabled:opacity-40"
                    disabled={!marketOpen}
                    onClick={async () => {
                      const cash = wallets.find((w) => w.user_id === me)?.cash ?? 0
                      if (!(await ask(acceptConfirm(p, nameOf(b.bidder_id), b.amount, cash)))) return
                      setActionError(await respond(b.id, true))
                    }}
                  >
                    Aceitar
                  </button>
                  <button className="btn-ghost btn-sm" onClick={() => void respond(b.id, false).then(setActionError)}>
                    Recusar
                  </button>
                </li>
              )
            })}
          </ul>
          {received.length === 0 && <p className="card mt-3 p-5 text-sm text-muted">Nenhum lance esperando resposta.</p>}
        </section>

        <section className="mt-6">
          <h2 className="font-display text-2xl">Enviados</h2>
          <ul className="card mt-3 divide-y divide-line">
            {sent.map((b) => (
              <li key={b.id} className={row}>
                {playerOf(b.player_id) && (
                  <PlayerPhoto key={b.player_id} name={playerOf(b.player_id)!.name} nbaId={playerOf(b.player_id)!.nba_id} size={44} />
                )}
                <span className="min-w-0 flex-1">
                  Você ofereceu <strong>{fmt(b.amount)}</strong> por <PlayerLink id={b.player_id} name={playerOf(b.player_id)?.name ?? 'jogador'} />
                  <span className="block text-xs text-muted">
                    Dono: {nameOf(b.owner_id)}
                    {b.fee ? ` · reservado ${fmt(b.amount + b.fee)} com a taxa` : ''}
                  </span>
                </span>
                <span className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider ${CHIP.open}`}>Aguardando</span>
                <button className="btn-ghost btn-sm" onClick={() => void cancel(b.id).then(setActionError)}>
                  Cancelar
                </button>
              </li>
            ))}
          </ul>
          {sent.length === 0 && <p className="card mt-3 p-5 text-sm text-muted">Nenhum lance aberto da sua parte.</p>}
        </section>

        </div>

        <section className="mt-6 flex min-h-0 flex-col lg:mt-0">
          <h2 className="font-display text-2xl">Histórico</h2>
          <ul className="card fit-scroll mt-3 divide-y divide-line">
            {history.map((b) => (
              <li key={b.id} className={row}>
                <span className="min-w-0 flex-1">
                  {nameOf(b.bidder_id)} → {nameOf(b.owner_id)}: <PlayerLink id={b.player_id} name={playerOf(b.player_id)?.name ?? 'jogador'} /> por{' '}
                  {fmt(b.amount)}
                  <span className="block text-xs text-muted">{new Date(b.created_at).toLocaleDateString('pt-BR')}</span>
                </span>
                <span className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider ${CHIP[b.status]}`}>
                  {STATUS[b.status]}
                </span>
              </li>
            ))}
          </ul>
          {history.length === 0 && <p className="card mt-3 p-5 text-sm text-muted">Ainda não há lances resolvidos.</p>}
        </section>
        </div>
      </main>
      {dialog}
    </Shell>
  )
}
