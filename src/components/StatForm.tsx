import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePlayers } from '@/store/players'
import { useRounds } from '@/store/rounds'
import { STAT_FIELDS } from '@/lib/importStats'
import type { StatKey } from '@/lib/importStats'
import { addDays, todayISO } from '@/lib/schedule'

const FIELDS = STAT_FIELDS.filter(([k]) => k !== 'games')
const zero = Object.fromEntries(FIELDS.map(([k]) => [k, 0])) as Record<StatKey, number>
const field = 'input mt-1'

export default function StatForm({ roundId }: { roundId: string }) {
  const players = usePlayers((s) => s.players)
  const round = useRounds((s) => s.rounds.find((r) => r.id === roundId))
  const { owners, saveGames } = useRounds()
  const first = round?.starts_on ?? ''
  const last = round ? addDays(round.starts_on, 6) : ''
  const [date, setDate] = useState(round && todayISO() >= first && todayISO() <= last ? todayISO() : first)
  const [playerId, setPlayerId] = useState('')
  const [vals, setVals] = useState<Record<StatKey, number>>(zero)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const existing = owners.find((o) => o.player_id === playerId && o.game_date === date)
    setVals(existing ? { ...zero, ...existing } : zero)
  }, [playerId, date, owners])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setDone(false)
    if (!playerId) return setError('Escolha o jogador.')
    if (!date || date < first || date > last) return setError('Escolha um dia dentro da rodada.')
    if (FIELDS.some(([k]) => !Number.isInteger(vals[k]) || vals[k] < 0)) {
      return setError('Use números inteiros, zero ou maiores.')
    }
    const err = await saveGames(date, [
      {
        player_id: playerId,
        points: vals.points,
        rebounds: vals.rebounds,
        assists: vals.assists,
        steals: vals.steals,
        blocks: vals.blocks,
        turnovers: vals.turnovers,
      },
    ])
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
      <label className="block">
        Dia do jogo
        <input type="date" className={field} min={first} max={last} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {FIELDS.map(([k, label]) => (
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
        Salvar jogo
      </button>
      {error && (
        <p role="alert" className="font-medium">
          {error}
        </p>
      )}
      {done && <p className="font-medium">Jogo salvo.</p>}
    </form>
  )
}
