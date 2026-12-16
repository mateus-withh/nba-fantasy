import { useEffect, useState } from 'react'
import StatsImport from '@/components/StatsImport'
import StatForm from '@/components/StatForm'
import { fmtDate } from '@/pages/Rounds'
import { roundStatus, useRounds } from '@/store/rounds'

/** Ferramentas de uma rodada: fechar, recalcular, importar/lançar jogos e apagar dias. */
export default function RoundTools() {
  const { rounds, owners, load, loadRound, closeRound, recalc, deleteDay } = useRounds()
  const [pick, setPick] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void load()
  }, [load])

  const current = [...rounds].reverse().find((r) => r.status !== 'closed') ?? rounds[0]
  const id = pick ?? current?.id ?? ''
  useEffect(() => {
    if (id) void loadRound(id)
  }, [id, loadRound])

  const round = rounds.find((r) => r.id === id)
  if (!round) return <p className="text-sm text-muted">Nenhuma rodada criada ainda. Crie a primeira acima.</p>
  const closed = round.status === 'closed'
  const days = [...new Set(owners.map((o) => o.game_date))].sort()

  async function onClose() {
    if (!window.confirm('Fechar a rodada? A pontuação dos elencos será registrada.')) return
    setMsg(await closeRound(id))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-muted">
          Rodada
          <select className="input ml-2 w-auto" value={id} onChange={(e) => setPick(e.target.value)}>
            {rounds.map((r) => (
              <option key={r.id} value={r.id}>
                Rodada {r.number} ({roundStatus(r)})
              </option>
            ))}
          </select>
        </label>
        {!closed && (
          <button onClick={() => void onClose()} className="btn">
            Fechar rodada
          </button>
        )}
        {closed && (
          <button onClick={async () => setMsg(await recalc(id))} className="btn">
            Recalcular pontos
          </button>
        )}
      </div>
      {msg && (
        <p role="alert" className="text-sm font-medium">
          {msg}
        </p>
      )}
      <details className="border-t border-line pt-4" open>
        <summary className="cursor-pointer font-semibold">Importar os jogos de um dia</summary>
        <StatsImport roundId={id} />
      </details>
      <details className="border-t border-line pt-4">
        <summary className="cursor-pointer font-semibold">Lançar ou corrigir um jogo</summary>
        <StatForm roundId={id} />
      </details>
      {days.length > 0 && (
        <details className="border-t border-line pt-4">
          <summary className="cursor-pointer font-semibold">Dias lançados ({days.length})</summary>
          <ul className="mt-3 text-sm">
            {days.map((d) => {
              const n = owners.filter((o) => o.game_date === d).length
              return (
                <li key={d} className="flex items-center gap-4 border-b border-line py-2">
                  <span className="w-24 font-semibold">{fmtDate(d)}</span>
                  <span className="flex-1">
                    {n} {n === 1 ? 'jogo' : 'jogos'}
                  </span>
                  <button
                    className="btn-ghost btn-sm"
                    onClick={async () => {
                      if (!window.confirm(`Apagar os ${n} jogos de ${fmtDate(d)}?`)) return
                      setMsg(await deleteDay(id, d))
                    }}
                  >
                    Apagar dia
                  </button>
                </li>
              )
            })}
          </ul>
          {closed && <p className="mt-2 text-sm">Depois de apagar ou corrigir jogos, use &quot;Recalcular pontos&quot;.</p>}
        </details>
      )}
    </div>
  )
}
