import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import Shell from '@/components/Shell'
import ScoringSettings from '@/components/ScoringSettings'
import UpcomingGames from '@/components/UpcomingGames'
import { addDays } from '@/lib/schedule'
import { useAuth } from '@/store/auth'
import { useRoster } from '@/store/roster'
import { roundStatus, useRounds } from '@/store/rounds'

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
export const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR')

export default function Rounds() {
  const isAdmin = useAuth((s) => s.profile?.role === 'admin')
  const { rounds, load, allScores, loadAllScores } = useRounds()
  const { profiles, load: loadRoster } = useRoster()
  useEffect(() => {
    void load()
    void loadAllScores()
    void loadRoster()
  }, [load, loadAllScores, loadRoster])

  const current = [...rounds].reverse().find((r) => r.status !== 'closed')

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
          <Link to="/admin?aba=rodadas" className="admin-link mt-6">
            <ShieldCheck size={18} aria-hidden /> Criar rodada, importar jogos e outras ferramentas ficam no Painel do administrador →
          </Link>
        )}

        <UpcomingGames />

        <ScoringSettings />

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
