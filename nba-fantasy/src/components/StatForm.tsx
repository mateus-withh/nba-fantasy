import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePlayers } from '@/store/players'
import { useRounds } from '@/store/rounds'
import { STAT_FIELDS } from '@/lib/importStats'
import type { StatKey } from '@/lib/importStats'

const zero = Object.fromEntries(STAT_FIELDS.map(([k]) => [k, 0])) as Record<StatKey, number>
const field = 'input mt-1'

export default function StatForm({ roundId }: { roundId: string }) {
  const players = usePlayers((s) => s.players)
  const { stats, saveStats } = useRounds()
  const [playerId, setPlayerId] = useState('')
  const [vals, setVals] = useState<Record<StatKey, number>>(zero)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const existing = stats.find((s) => s.player_id === playerId)
    setVals(existing ? { ...zero, ...existing } : zero)
  }, [playerId, stats])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setDone(false)
    if (!playerId) return setError('Escolha o jogador.')
    if (STAT_FIELDS.some(([k]) => !Number.isInteger(vals[k]) || vals[k] < 0)) {
      return setError('Use números inteiros, zero ou maiores.')
    }
    if (vals.games === 0) return setError('Informe quantos jogos o jogador fez na rodada.')
    const err = await saveStats(roundId, [{ player_id: playerId, ...vals }])
    if (err) return setError(err)
    setError(null)
    setDone(true)
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 text-sm">
      <label className="block">
        Jogador
        <select className={field} value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
          <option value="">Escolha…</option>
          {players
            .filter((p) => p.active)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.nba_team})
              </option>
            ))}
        </select>
      </label>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
        {STAT_FIELDS.map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="number"
              min={0}
              className={field}
              value={vals[k]}
              onChange={(e) => setVals({ ...vals, [k]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
      <button type="submit" className="btn">
        Salvar estatísticas
      </button>
      {error && (
        <p role="alert" className="font-medium">
          {error}
        </p>
      )}
      {done && <p className="font-medium">Estatísticas salvas.</p>}
    </form>
  )
}
