import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePlayers } from '@/store/players'
import { useTeams } from '@/store/teams'
import { MAX_PRICE, MIN_PRICE, POSITIONS, validateInput } from '@/lib/importPlayers'
import type { Player, Position } from '@/types'

interface Props {
  editing: Player | null
  onDone: () => void
}

const label = 'text-sm text-muted'

export default function PlayerForm({ editing, onDone }: Props) {
  const save = usePlayers((s) => s.save)
  const teams = useTeams((s) => s.teams)
  const [name, setName] = useState('')
  const [team, setTeam] = useState('')
  const [position, setPosition] = useState<Position>('PG')
  const [position2, setPosition2] = useState<Position | ''>('')
  const [price, setPrice] = useState(5000)
  const [nbaId, setNbaId] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setName(editing?.name ?? '')
    setTeam(editing?.nba_team ?? '')
    setPosition(editing?.position ?? 'PG')
    setPosition2(editing?.position2 ?? '')
    setPrice(editing?.price ?? 5000)
    setNbaId(editing?.nba_id ? String(editing.nba_id) : '')
    setError(null)
  }, [editing])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const input = validateInput({ name, nba_team: team, position, position2, price, nba_id: nbaId })
    if (typeof input === 'string') return setError(input)
    const err = await save(editing ? { ...input, nba_id: input.nba_id ?? null } : input, editing?.id)
    if (err) return setError(err)
    setError(null)
    if (!editing) {
      setName('')
      setTeam('')
      setNbaId('')
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-4 sm:items-end">
      <label className={`${label} sm:col-span-2`}>
        Nome
        <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className={label}>
        Time
        <select className="input mt-1" value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="">Escolha…</option>
          {teams.map((t) => (
            <option key={t.abbr} value={t.abbr}>
              {t.abbr} — {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Posição
        <select className="input mt-1" value={position} onChange={(e) => setPosition(e.target.value as Position)}>
          {POSITIONS.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label className={label}>
        2ª posição (opcional)
        <select className="input mt-1" value={position2} onChange={(e) => setPosition2(e.target.value as Position | '')}>
          <option value="">Nenhuma</option>
          {POSITIONS.filter((p) => p !== position).map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label className={label}>
        Preço (Hoops)
        <input
          type="number"
          className="input mt-1"
          min={MIN_PRICE}
          max={MAX_PRICE}
          step={100}
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
      </label>
      <label className={`${label} sm:col-span-2`}>
        ID ou link da NBA (opcional, para a foto)
        <input
          className="input mt-1"
          placeholder="2544 ou nba.com/player/2544/…"
          value={nbaId}
          onChange={(e) => setNbaId(e.target.value)}
        />
      </label>
      <div className="flex gap-2">
        <button type="submit" className="btn">
          {editing ? 'Salvar alterações' : 'Salvar jogador'}
        </button>
        {editing && (
          <button type="button" onClick={onDone} className="btn-ghost">
            Cancelar
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium sm:col-span-4">
          {error}
        </p>
      )}
    </form>
  )
}
