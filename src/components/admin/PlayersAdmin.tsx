import { useEffect, useState } from 'react'
import PlayerForm from '@/components/PlayerForm'
import ImportPanel from '@/components/ImportPanel'
import TransferImport from '@/components/TransferImport'
import TransferPanel from '@/components/TransferPanel'
import PhotoIdsPanel from '@/components/PhotoIdsPanel'
import TeamLogo from '@/components/TeamLogo'
import { hoops } from '@/lib/money'
import { usePlayers } from '@/store/players'
import { useTeams } from '@/store/teams'
import type { Player } from '@/types'

/** Cadastro, edição, ativação, importações, fotos e transferências de jogadores. */
export default function PlayersAdmin() {
  const { players, load, setActive } = usePlayers()
  const loadTeams = useTeams((s) => s.load)
  const [editing, setEditing] = useState<Player | null>(null)
  const [q, setQ] = useState('')
  const [moving, setMoving] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void load()
    void loadTeams()
  }, [load, loadTeams])

  const term = q.trim().toLowerCase()
  const found = term ? players.filter((p) => p.name.toLowerCase().includes(term)).slice(0, 8) : []
  const mover = players.find((p) => p.id === moving)

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted">{editing ? `Editando ${editing.name}` : 'Novo jogador'}</h3>
        <PlayerForm editing={editing} onDone={() => setEditing(null)} />
      </div>

      <div className="border-t border-line pt-4">
        <h3 className="font-semibold">Achar jogador para editar, ativar ou transferir</h3>
        <input
          type="search"
          className="input mt-2 max-w-sm"
          placeholder="Buscar por nome"
          aria-label="Buscar jogador"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium">
            {error}
          </p>
        )}
        {found.length > 0 && (
          <ul className="mt-3 text-sm">
            {found.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 border-b border-line py-2">
                <TeamLogo abbr={p.nba_team} size={22} />
                <span className="min-w-0 flex-1">
                  <strong>{p.name}</strong>
                  <span className="ml-2 text-muted">
                    {p.nba_team} · {p.position}
                    {p.position2 ? `/${p.position2}` : ''} · {hoops(p.price)}
                    {!p.active && ' · inativo'}
                  </span>
                </span>
                <button
                  className="link text-xs"
                  onClick={() => {
                    setEditing(p)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  Editar
                </button>
                <button className="link text-xs" onClick={async () => setError(await setActive(p.id, !p.active))}>
                  {p.active ? 'Desativar' : 'Ativar'}
                </button>
                <button className="link text-xs" onClick={() => setMoving(p.id)}>
                  Transferir de time
                </button>
              </li>
            ))}
          </ul>
        )}
        {term && found.length === 0 && <p className="mt-2 text-sm text-muted">Nenhum jogador com esse nome.</p>}
        {mover && (
          <div className="mt-4 max-w-xl">
            <p className="mb-2 text-sm font-semibold">Transferência de {mover.name}</p>
            <TransferPanel key={mover.id} player={mover} adminTools />
          </div>
        )}
      </div>

      <details className="border-t border-line pt-4">
        <summary className="cursor-pointer font-semibold">Importar jogadores em lote</summary>
        <ImportPanel />
      </details>
      <details className="border-t border-line pt-4">
        <summary className="cursor-pointer font-semibold">Transferências e trades por CSV</summary>
        <TransferImport />
      </details>
      <details className="border-t border-line pt-4">
        <summary className="cursor-pointer font-semibold">Fotos dos jogadores</summary>
        <PhotoIdsPanel />
      </details>
    </div>
  )
}
