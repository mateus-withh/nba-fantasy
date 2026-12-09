import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import ValuationSettings from '@/components/ValuationSettings'
import BackupPanel from '@/components/BackupPanel'
import ScoringSettings from '@/components/ScoringSettings'
import ScheduleImport from '@/components/ScheduleImport'
import { useAuth } from '@/store/auth'
import { isMarketOpen, roundStatus, useRounds } from '@/store/rounds'

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
export const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR')

const field = 'input mt-1'

export default function Rounds() {
  const isAdmin = useAuth((s) => s.profile?.role === 'admin')
  const { rounds, load, createRound } = useRounds()
  const open = isMarketOpen(rounds)
  const [num, setNum] = useState('')
  const [startsOn, setStartsOn] = useState('')
  const [lockAt, setLockAt] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void load()
  }, [load])

  const nextNumber = (rounds[0]?.number ?? 0) + 1
  const current = [...rounds].reverse().find((r) => r.status !== 'closed')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!startsOn || !lockAt) return setError('Informe o início da semana e o horário de travamento.')
    const err = await createRound({
      number: num ? Number(num) : nextNumber,
      starts_on: startsOn,
      lock_at: new Date(lockAt).toISOString(),
    })
    if (err) return setError(err)
    setError(null)
    setNum('')
    setStartsOn('')
    setLockAt('')
  }

  return (
    <Shell>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="font-display text-5xl">Rodadas</h1>

        <p className="mt-2 font-medium">
          {!current
            ? 'Nenhuma rodada em aberto. O mercado está aberto.'
            : open
              ? `Rodada ${current.number}: o mercado fecha em ${fmtDateTime(current.lock_at)}.`
              : `Mercado fechado: rodada ${current.number} em andamento.`}
        </p>

        {isAdmin && (
          <form onSubmit={submit} className="mt-8 card p-4">
            <h2 className="font-semibold">Nova rodada</h2>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-[6rem_1fr_1fr_auto] sm:items-end">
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
              <label>
                Travamento (1º jogo)
                <input
                  type="datetime-local"
                  className={field}
                  value={lockAt}
                  onChange={(e) => setLockAt(e.target.value)}
                />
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
        {isAdmin && <ScheduleImport />}
        {isAdmin && <BackupPanel />}

        <ul className="mt-8 border-t border-line">
          {rounds.map((r) => (
            <li key={r.id} className="border-b border-line">
              <Link to={`/rodadas/${r.id}`} className="flex flex-wrap items-center gap-x-4 py-3 text-sm hover:underline">
                <span className="w-24 font-semibold">Rodada {r.number}</span>
                <span className="flex-1">
                  Semana de {fmtDate(r.starts_on)}, trava {fmtDateTime(r.lock_at)}
                </span>
                <span className="opacity-70">{roundStatus(r)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {rounds.length === 0 && <p className="mt-3 text-sm">Nenhuma rodada criada ainda.</p>}
      </main>
    </Shell>
  )
}
