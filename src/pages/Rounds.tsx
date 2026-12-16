import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import ValuationSettings from '@/components/ValuationSettings'
import BackupPanel from '@/components/BackupPanel'
import ScoringSettings from '@/components/ScoringSettings'
import ScheduleImport from '@/components/ScheduleImport'
import MarketControl from '@/components/MarketControl'
import EconomyControl from '@/components/EconomyControl'
import { addDays } from '@/lib/schedule'
import { useAuth } from '@/store/auth'
import { useRoster } from '@/store/roster'
import { roundStatus, useRounds } from '@/store/rounds'

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
export const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR')

const field = 'input mt-1'

export default function Rounds() {
  const isAdmin = useAuth((s) => s.profile?.role === 'admin')
  const { rounds, load, createRound, allScores, loadAllScores } = useRounds()
  const { profiles, load: loadRoster } = useRoster()
  const [num, setNum] = useState('')
  const [startsOn, setStartsOn] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void load()
    void loadAllScores()
    void loadRoster()
  }, [load, loadAllScores, loadRoster])

  const nextNumber = (rounds[0]?.number ?? 0) + 1
  const current = [...rounds].reverse().find((r) => r.status !== 'closed')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!startsOn) return setError('Informe o dia em que a semana começa.')
    const err = await createRound({
      number: num ? Number(num) : nextNumber,
      starts_on: startsOn,
    })
    if (err) return setError(err)
    setError(null)
    setNum('')
    setStartsOn('')
  }

  return (
    <Shell>
      <main className="mx-auto max-w-4xl px-5 py-8">
        <h1 className="font-display text-4xl">Rodadas</h1>

        <p className="mt-2 text-sm text-muted">
          {!current
            ? 'Nenhuma rodada em aberto.'
            : `Rodada ${current.number} em andamento. O mercado fecha no 1º jogo do dia e reabre 3h depois do início do último. Cada jogo vale para quem era dono na hora dele.`}
        </p>

        {isAdmin && (
          <form onSubmit={submit} className="mt-8 card p-4">
            <h2 className="font-semibold">Nova rodada</h2>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-[6rem_1fr_auto] sm:items-end">
              <label>
                Número
                <input
                  type="number"
                  min={1}
                  className={field}
                  placeholder={String(nextNumber)}
                  value={num}
                  onChange={(e) => setNum(e.target.value)}
                />
              </label>
              <label>
                Semana começa em
                <input type="date" className={field} value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
              </label>
              <button type="submit" className="btn">
                Criar rodada
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-2 text-sm font-medium">
                {error}
              </p>
            )}
          </form>
        )}

        <ScoringSettings />
        {isAdmin && <ValuationSettings />}
        {isAdmin && <MarketControl />}
        {isAdmin && <EconomyControl />}
        {isAdmin && <ScheduleImport />}
        {isAdmin && <BackupPanel />}

        <ul className="mt-8 space-y-3">
          {rounds.map((r) => {
            const pts = profiles.map((p) => ({
              name: p.display_name,
              total: allScores.filter((x) => x.round_id === r.id && x.user_id === p.id).reduce((sum, x) => sum + x.fantasy, 0),
            }))
            const best = Math.max(0, ...pts.map((x) => x.total))
            const hasScores = r.status === 'closed' && pts.length === 2
            return (
              <li key={r.id}>
                <Link to={`/rodadas/${r.id}`} className="card flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 hover:bg-raised/40">
                  <span className="font-display num text-4xl leading-none">{r.number}</span>
                  <span className="min-w-0 flex-1">
                    <strong className="block">Rodada {r.number}</strong>
                    <span className="text-xs text-muted">
                      Semana de {fmtDate(r.starts_on)} a {fmtDate(addDays(r.starts_on, 6))}
                    </span>
                  </span>
                  {hasScores && (
                    <span className="num text-right text-sm">
                      {pts.map((x, i) => (
                        <span key={x.name}>
                          {i > 0 && <span className="mx-1.5 text-muted">x</span>}
                          <span className={x.total === best && best > 0 ? 'text-lg font-bold' : 'text-muted'}>
                            {x.total.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                          </span>
                        </span>
                      ))}
                    </span>
                  )}
                  <span
                    className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider ${r.status === 'closed' ? 'bg-up/20 text-up' : 'bg-fg/15'}`}
                  >
                    {roundStatus(r)}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
        {rounds.length === 0 && <p className="mt-3 text-sm">Nenhuma rodada criada ainda.</p>}
      </main>
    </Shell>
  )
}
