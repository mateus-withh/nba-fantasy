import { useState } from 'react'
import TeamLogo from '@/components/TeamLogo'
import { fmtDateTime } from '@/pages/Rounds'
import { useAuth } from '@/store/auth'
import { useTeams } from '@/store/teams'
import type { Player } from '@/types'

export default function TransferPanel({ player, adminTools = false }: { player: Player; adminTools?: boolean }) {
  const isAdmin = useAuth((s) => s.profile?.role === 'admin') && adminTools
  const teams = useTeams((s) => s.teams)
  const all = useTeams((s) => s.transfers)
  const transfer = useTeams((s) => s.transfer)
  const history = all.filter((t) => t.player_id === player.id)

  const [to, setTo] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function run() {
    if (!to) return setMsg({ ok: false, text: 'Escolha o novo time.' })
    setBusy(true)
    const err = await transfer(player.id, to, note)
    setBusy(false)
    if (err) return setMsg({ ok: false, text: err })
    setMsg({ ok: true, text: `${player.name} agora joga em ${to}.` })
    setTo('')
    setNote('')
  }

  if (!isAdmin && history.length === 0) return null

  return (
    <section className="card p-5">
      <h3 className="font-display text-xl">Transferências</h3>

      {history.length > 0 ? (
        <ul className="mt-3 text-sm">
          {history.map((t) => (
            <li key={t.id} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
              <TeamLogo abbr={t.from_team} size={20} />
              <span className="text-muted">→</span>
              <TeamLogo abbr={t.to_team} size={20} />
              <span className="min-w-0 flex-1">
                {t.from_team} → {t.to_team}
                {t.note && <span className="block truncate text-xs text-muted">{t.note}</span>}
              </span>
              <span className="text-xs text-muted">{fmtDateTime(t.moved_at)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">Nenhuma transferência registrada.</p>
      )}

      {isAdmin && (
        <div className="mt-4 space-y-2 text-sm">
          <label className="block text-muted">
            Transferir para
            <select className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">Escolha o time…</option>
              {teams
                .filter((t) => t.abbr !== player.nba_team)
                .map((t) => (
                  <option key={t.abbr} value={t.abbr}>
                    {t.name} ({t.abbr})
                  </option>
                ))}
            </select>
          </label>
          <label className="block text-muted">
            Observação (opcional)
            <input
              className="input mt-1"
              value={note}
              maxLength={120}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: trade com o Heat"
            />
          </label>
          <button onClick={() => void run()} disabled={busy} className="btn">
            Transferir jogador
          </button>
          {msg && (
            <p role="status" className={msg.ok ? 'font-medium' : 'font-medium text-down'}>
              {msg.text}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
