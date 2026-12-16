import { useState } from 'react'
import type { FormEvent } from 'react'
import { addDays } from '@/lib/schedule'
import { useRounds } from '@/store/rounds'

const field = 'input mt-1'

export default function NewRound() {
  const { rounds, createRound } = useRounds()
  const [num, setNum] = useState('')
  const [startsOn, setStartsOn] = useState('')
  const [error, setError] = useState<string | null>(null)
  const nextNumber = (rounds[0]?.number ?? 0) + 1
  const suggestion = rounds[0] ? addDays(rounds[0].starts_on, 7) : ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!startsOn) return setError('Informe o dia em que a semana começa.')
    const err = await createRound({ number: num ? Number(num) : nextNumber, starts_on: startsOn })
    if (err) return setError(err)
    setError(null)
    setNum('')
    setStartsOn('')
  }

  return (
    <form onSubmit={submit}>
      <div className="grid gap-3 text-sm sm:grid-cols-[6rem_1fr_auto] sm:items-end">
        <label>
          Número
          <input type="number" min={1} className={field} placeholder={String(nextNumber)} value={num} onChange={(e) => setNum(e.target.value)} />
        </label>
        <label>
          Semana começa em
          <input type="date" className={field} value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
        </label>
        <button type="submit" className="btn">
          Criar rodada
        </button>
      </div>
      {suggestion && (
        <p className="mt-2 text-xs text-muted">
          A última rodada começou em {new Date(`${rounds[0].starts_on}T12:00:00`).toLocaleDateString('pt-BR')}; a próxima costuma começar em{' '}
          <button type="button" className="link" onClick={() => setStartsOn(suggestion)}>
            {new Date(`${suggestion}T12:00:00`).toLocaleDateString('pt-BR')}
          </button>
          .
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium">
          {error}
        </p>
      )}
    </form>
  )
}
