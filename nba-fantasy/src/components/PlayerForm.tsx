import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePlayers } from '@/store/players'
import { MAX_PRICE, MIN_PRICE, POSITIONS, validateInput } from '@/lib/importPlayers'
import type { Player, Position } from '@/types'

interface Props {
  editing: Player | null
  onDone: () => void
}

const field = 'input mt-1'

export default function PlayerForm({ editing, onDone }: Props) {
  const save = usePlayers((s) => s.save)
  const [name, setName] = useState('')
  const [team, setTeam] = useState('')
  const [position, setPosition] = useState<Position>('PG')
  const [price, setPrice] = useState(5000)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setName(editing?.name ?? '')
    setTeam(editing?.nba_team ?? '')
    setPosition(editing?.position ?? 'PG')
    setPrice(editing?.price ?? 5000)
    setError(null)
  }, [editing])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const input = validateInput({ name, nba_team: team, position, price })
    if (typeof input === 'string') return setError(input)
    const err = await save(input, editing?.id)
    if (err) return setError(err)
    setError(null)
    if (!editing) {
      setName('')
      setTeam('')
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] sm:items-end">
      <label className="text-sm">
        Nome
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="text-sm">
        Time (sigla)
        <input className={field} maxLength={4} value={team} onChange={(e) => setTeam(e.target.value)} />
      </label>
      <label className="text-sm">
        Posição
        <select className={field} value={position} onChange={(e) => setPosition(e.target.value as Position)}>
          {POSITIONS.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Preço
        <input
          type="number"
          className={field}
          min={MIN_PRICE}
          max={MAX_PRICE}
          step={100}
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
      </label>
      <div className="flex gap-2">
        <button type="submit" className="btn">
          {editing ? 'Salvar alterações' : 'Salvar jogador'}
        </button>
        {editing && (
          <button type="button" onClick={onDone} className="px-2 py-2 link">
            Cancelar
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium sm:col-span-5">
          {error}
        </p>
      )}
    </form>
  )
}
