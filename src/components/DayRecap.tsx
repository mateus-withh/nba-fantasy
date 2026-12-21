import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import PlayerPhoto from '@/components/PlayerPhoto'
import { useAuth } from '@/store/auth'
import { useDayRecap } from '@/store/dayRecap'
import type { RecapRow } from '@/store/dayRecap'
import { usePlayers } from '@/store/players'
import { useScoring } from '@/store/scoring'

const dec = (n: number, d = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const br = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })

// "Não exibir mais desse dia": guardado neste navegador, por usuário e por dia
const forever = (me: string, date: string) => `recap-off:${me}:${date}`
const session = (me: string, date: string) => `recap-seen:${me}:${date}`

// Navegadores com armazenamento bloqueado lançam erro até ao acessar `localStorage`
function read(kind: 'local' | 'session', key: string): boolean {
  try {
    return (kind === 'local' ? window.localStorage : window.sessionStorage).getItem(key) === '1'
  } catch {
    return false
  }
}
function write(kind: 'local' | 'session', key: string) {
  try {
    ;(kind === 'local' ? window.localStorage : window.sessionStorage).setItem(key, '1')
  } catch {
    /* sem armazenamento: o aviso só volta na próxima visita */
  }
}

/** Bônus que o jogo levou (só em jogos a partir da data de início dos bônus) */
function tags(r: RecapRow, bonusFrom: string | null): string[] {
  if (!bonusFrom || r.game.game_date < bonusFrom) return []
  const g = r.game
  const cats = [g.points, g.rebounds, g.assists, g.steals, g.blocks].filter((v) => v >= 10).length
  const out: string[] = []
  if (cats >= 3) out.push('Triplo-duplo')
  else if (cats === 2) out.push('Duplo-duplo')
  const t3 = r.extras?.fg3m
  if (t3 && t3 > 0) out.push(`${t3} ${t3 === 1 ? 'bola' : 'bolas'} de 3`)
  return out
}

function Content({ onClose }: { onClose: (hideDay: boolean) => void }) {
  const recap = useDayRecap((s) => s.recap)
  const players = usePlayers((s) => s.players)
  const bonusFrom = useScoring((s) => s.bonuses?.starts_on ?? null)
  const [hide, setHide] = useState(false)

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose(hide)
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose, hide])

  if (!recap) return null
  const byId = new Map(players.map((p) => [p.id, p]))

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose(hide)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Resumo do dia"
        className="card flex max-h-[90vh] w-full max-w-lg flex-col p-6 shadow-2xl"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Jogos lançados</p>
        <h2 className="font-display text-2xl capitalize leading-tight">{br(recap.date)}</h2>
        <p className="mt-1 text-sm text-muted">
          Seus jogadores somaram <b className="num text-fg">{dec(recap.total)}</b> pontos fantasy.
        </p>

        <ul className="mt-4 grid flex-1 gap-2 overflow-y-auto pr-1">
          {recap.rows.map((r) => {
            const p = byId.get(r.game.player_id)
            const g = r.game
            const x = r.extras
            const extra = [
              x?.minutes != null ? `${dec(x.minutes, 0)} min` : null,
              x?.fgm != null && x.fga != null ? `quadra ${x.fgm}/${x.fga}` : null,
              x?.fg3m != null && x.fg3a != null ? `3 pts ${x.fg3m}/${x.fg3a}` : null,
            ].filter(Boolean)
            const t = tags(r, bonusFrom)
            return (
              <li key={g.game_log_id} className="rounded-xl border border-line bg-black/20 p-3">
                <div className="flex items-center gap-3">
                  <PlayerPhoto name={p?.name ?? '?'} nbaId={p?.nba_id ?? null} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p?.name ?? 'Jogador'}</p>
                    <p className="num text-xs text-muted">
                      {g.points} PTS · {g.rebounds} REB · {g.assists} AST · {g.steals} STL · {g.blocks} BLK · {g.turnovers} TOV
                    </p>
                  </div>
                  <b className="num text-xl">{dec(g.fantasy)}</b>
                </div>
                {(extra.length > 0 || t.length > 0) && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[52px] text-xs text-muted">
                    {extra.length > 0 && <span>{extra.join(' · ')}</span>}
                    {t.map((label) => (
                      <span key={label} className="rounded-full bg-white/15 px-2 py-0.5 font-semibold text-fg">
                        {label}
                      </span>
                    ))}
                  </p>
                )}
              </li>
            )
          })}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />
            Não exibir mais desse dia
          </label>
          <div className="flex gap-2">
            <Link to="/elenco" className="btn-ghost btn-sm" onClick={() => onClose(hide)}>
              Ver elenco
            </Link>
            <button type="button" className="btn btn-sm" autoFocus onClick={() => onClose(hide)}>
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Ao entrar, avisa que saíram jogos novos e mostra como foram os jogadores do usuário naquele dia. */
export default function DayRecap() {
  const me = useAuth((s) => s.session?.user.id)
  const recap = useDayRecap((s) => s.recap)
  const loadRecap = useDayRecap((s) => s.load)
  const loadPlayers = usePlayers((s) => s.load)
  const loadScoring = useScoring((s) => s.load)
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    if (!me) return
    void loadRecap(me)
    void loadPlayers()
    void loadScoring()
  }, [me, loadRecap, loadPlayers, loadScoring])

  if (!me || !recap || closed) return null
  if (read('local', forever(me, recap.date)) || read('session', session(me, recap.date))) return null

  function close(hideDay: boolean) {
    if (!me || !recap) return
    write('session', session(me, recap.date)) // fechou: não reaparece nesta visita
    if (hideDay) write('local', forever(me, recap.date))
    setClosed(true)
  }

  return createPortal(<Content onClose={close} />, document.body)
}
